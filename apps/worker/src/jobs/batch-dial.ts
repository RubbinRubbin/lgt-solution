import type { Job, Queue } from 'bullmq';
import type pino from 'pino';
import { prisma } from '@lgt/shared/db';
import { decrypt } from '@lgt/shared/encryption';
import { isPhoneOpposed } from '../lib/rpo-cache.js';
import type { RpoClient } from '../lib/rpo-client.js';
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
 * Gate compliance: per ogni contatto interroga RPO (cache 15 giorni). Se il
 * numero è iscritto al Registro Pubblico Opposizioni, segna doNotCall e
 * salta. Senza questo gate, l'outbound è violazione GDPR per-se.
 *
 * Idempotente: se un Contact ha già una Call non terminata, la salta.
 */
export async function processBatchDial(
  job: Job<BatchDialJobData>,
  dialQueue: Queue<DialJobData>,
  rpoClient: RpoClient,
  logger: pino.Logger,
): Promise<{ enqueued: number; skipped: number; rpoOpposed: number }> {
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
  let rpoOpposed = 0;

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

    // RPO gate (DPR 178/2010): se il numero è iscritto, marca doNotCall e skippa.
    // Errori RPO (cert scaduto, web service down) sollevano: il batch fallisce,
    // BullMQ retry, l'operatore vede l'errore nei log — meglio fail-closed che
    // chiamare in violazione.
    try {
      const phoneE164 = decrypt(contact.phoneEnc);
      const opposed = await isPhoneOpposed(phoneE164, contact.phoneHash, rpoClient);
      if (opposed) {
        await prisma.contact.update({
          where: { id: contact.id },
          data: { doNotCall: true, dncReason: 'RPO_OPPOSED', dncAt: new Date() },
        });
        rpoOpposed++;
        continue;
      }
    } catch (err) {
      logger.error(
        { contactId: contact.id, err: (err as Error).message },
        'RPO check failed — abort batch (fail-closed)',
      );
      throw err;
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

  logger.info({ listId, enqueued, skipped, rpoOpposed }, 'batch dial complete');
  return { enqueued, skipped, rpoOpposed };
}
