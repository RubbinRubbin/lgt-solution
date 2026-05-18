import type { Job, Queue } from 'bullmq';
import type pino from 'pino';
import { prisma } from '@lgt/shared/db';
import type { DialJobData } from './dial.js';

export interface BatchDialJobData {
  listId: string;
  scriptType: 'REFERRAL' | 'RIATTIVAZIONE' | 'WIN_BACK';
  /** Max chiamate al minuto (default 30). Spread su 60s con `delay`. */
  callsPerMinute?: number;
}

/**
 * Job `calls.batch-dial`: dato un listId, crea N Call (status QUEUED) e
 * accoda N job `calls.dial` con delay scalare per rispettare il rate-limit.
 *
 * Idempotente: se un Contact ha già una Call non terminata, la salta.
 */
export async function processBatchDial(
  job: Job<BatchDialJobData>,
  dialQueue: Queue<DialJobData>,
  logger: pino.Logger,
): Promise<{ enqueued: number; skipped: number }> {
  const { listId, scriptType, callsPerMinute = 30 } = job.data;
  // Difensivo: job data malformato (0, negativo, NaN) farebbe delay = NaN/Infinity
  const rate = Number.isFinite(callsPerMinute) && callsPerMinute > 0 ? callsPerMinute : 30;
  const intervalMs = Math.floor(60_000 / rate);

  const list = await prisma.contactList.findUnique({
    where: { id: listId },
    include: {
      contacts: {
        where: { doNotCall: false }, // GDPR: skip contatti che hanno chiesto opt-out
      },
    },
  });
  if (!list) throw new Error(`list not found: ${listId}`);

  let enqueued = 0;
  let skipped = 0;

  for (const contact of list.contacts) {
    // Skip se già esiste una chiamata "viva"
    const existing = await prisma.call.findFirst({
      where: {
        contactId: contact.id,
        status: { in: ['QUEUED', 'DIALING', 'IN_PROGRESS', 'COMPLETED'] },
      },
    });
    if (existing) {
      skipped++;
      continue;
    }

    const call = await prisma.call.create({
      data: {
        contactId: contact.id,
        status: 'QUEUED',
        attemptNumber: 1,
        scheduledAt: new Date(Date.now() + enqueued * intervalMs),
      },
    });

    const data: DialJobData = {
      internalCallId: call.id,
      scriptType,
      attemptNumber: 1,
    };
    await dialQueue.add('dial', data, {
      delay: enqueued * intervalMs,
      attempts: 3,
      backoff: { type: 'exponential', delay: 5_000 },
      removeOnComplete: { age: 86_400 }, // tieni storico 1 giorno in BullMQ
      removeOnFail: { age: 7 * 86_400 },
    });
    enqueued++;
  }

  logger.info({ listId, enqueued, skipped }, 'batch dial complete');
  return { enqueued, skipped };
}
