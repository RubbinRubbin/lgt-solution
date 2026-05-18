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

const WEEKDAY_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

/**
 * Estrae giorno-della-settimana (0=dom..6=sab) e ora (0-23) in fuso Europe/Rome.
 * Usa Intl così CET/CEST (DST) è gestito automaticamente dall'engine.
 */
function romeParts(d: Date): { weekday: number; hour: number } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Europe/Rome',
    weekday: 'short',
    hour: 'numeric',
    hour12: false,
  }).formatToParts(d);
  const wd = parts.find((p) => p.type === 'weekday')?.value ?? 'Sun';
  const hourRaw = parseInt(parts.find((p) => p.type === 'hour')?.value ?? '0', 10);
  return { weekday: WEEKDAY_INDEX[wd] ?? 0, hour: hourRaw % 24 /* "24" a mezzanotte */ };
}

/** Sposta avanti `at` finché non cade in fascia oraria consentita (timezone Europe/Rome). */
function nextAllowedSlot(at: Date): Date {
  const d = new Date(at);
  // domenica = 0. Bound difensivo: max ~3 settimane di step da 30min.
  for (let i = 0; i < 1000; i++) {
    const { weekday, hour } = romeParts(d);
    const inMorning = hour >= 9 && hour < 13;
    const inAfternoon = hour >= 15 && hour < 19;
    if (weekday !== 0 && (inMorning || inAfternoon)) return d;
    d.setUTCMinutes(d.getUTCMinutes() + 30);
  }
  return d;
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
