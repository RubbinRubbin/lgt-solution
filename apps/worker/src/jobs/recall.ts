import type { Job, Queue } from 'bullmq';
import type pino from 'pino';
import { prisma } from '@lgt/shared/db';
import type { DialJobData } from './dial.js';

export interface RecallJobData {
  internalCallId: string;
}

/**
 * Politica di re-call (PDF preventivo: "orari, fasce, numero tentativi"):
 *   - Max 4 tentativi totali
 *   - Delay crescente: t+30min, t+2h, t+24h, t+72h
 *   - Solo nelle fasce orarie consentite (Italia: 09-13 e 15-19, lun-sab)
 */
const MAX_ATTEMPTS = 4;
const DELAYS_MS = [30 * 60_000, 2 * 3_600_000, 24 * 3_600_000, 72 * 3_600_000];

/** Sposta avanti `at` finché non cade in fascia oraria consentita (timezone Europe/Rome). */
function nextAllowedSlot(at: Date): Date {
  const d = new Date(at);
  // domenica = 0
  while (true) {
    const day = d.getUTCDay(); // approssimazione UTC ok per filtri grossolani
    const hourRome = (d.getUTCHours() + 1) % 24; // CET (semplificazione: ignoriamo DST)
    if (day !== 0 && ((hourRome >= 9 && hourRome < 13) || (hourRome >= 15 && hourRome < 19))) {
      return d;
    }
    d.setUTCMinutes(d.getUTCMinutes() + 30);
  }
}

export async function processRecall(
  job: Job<RecallJobData>,
  dialQueue: Queue<DialJobData>,
  logger: pino.Logger,
): Promise<{ scheduled: boolean; reason?: string }> {
  const { internalCallId } = job.data;
  const prev = await prisma.call.findUnique({
    where: { id: internalCallId },
    include: { contact: { include: { list: true } } },
  });
  if (!prev) return { scheduled: false, reason: 'call not found' };

  if (prev.attemptNumber >= MAX_ATTEMPTS) {
    return { scheduled: false, reason: 'max attempts reached' };
  }

  const delay = DELAYS_MS[prev.attemptNumber - 1] ?? 24 * 3_600_000;
  const scheduledAt = nextAllowedSlot(new Date(Date.now() + delay));

  const newCall = await prisma.call.create({
    data: {
      contactId: prev.contactId,
      status: 'QUEUED',
      attemptNumber: prev.attemptNumber + 1,
      scheduledAt,
    },
  });

  const data: DialJobData = {
    internalCallId: newCall.id,
    scriptType: prev.contact.list.type,
    attemptNumber: newCall.attemptNumber,
  };
  await dialQueue.add('dial', data, {
    delay: scheduledAt.getTime() - Date.now(),
    attempts: 3,
    backoff: { type: 'exponential', delay: 5_000 },
  });

  logger.info(
    { internalCallId, newCallId: newCall.id, attempt: newCall.attemptNumber, scheduledAt },
    'recall scheduled',
  );
  return { scheduled: true };
}
