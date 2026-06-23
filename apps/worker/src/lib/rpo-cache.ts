import { prisma } from '@lgt/shared/db';
import type { RpoClient } from './rpo-client.js';

const TTL_DAYS = 15;
const TTL_MS = TTL_DAYS * 24 * 60 * 60 * 1000;

/**
 * Controlla se un numero è iscritto al Registro Pubblico Opposizioni.
 *
 * Pipeline:
 *   1. Lookup cache locale per phoneHash (SHA-256 deterministico).
 *   2. Se presente e fresh (<15 giorni), ritorna l'esito cached.
 *   3. Altrimenti interroga il web service RPO e fa upsert in cache.
 *
 * Idempotente sul phoneHash: se due processi gareggiano sullo stesso numero,
 * uno vince l'upsert e l'altro lo riusa.
 */
export async function isPhoneOpposed(
  phoneE164: string,
  phoneHash: string,
  client: RpoClient,
): Promise<boolean> {
  const cached = await prisma.rpoCheck.findUnique({ where: { phoneHash } });
  if (cached && Date.now() - cached.checkedAt.getTime() < TTL_MS) {
    return cached.isOpposed;
  }
  const isOpposed = await client.checkNumber(phoneE164);
  await prisma.rpoCheck.upsert({
    where: { phoneHash },
    create: { phoneHash, isOpposed },
    update: { isOpposed, checkedAt: new Date() },
  });
  return isOpposed;
}
