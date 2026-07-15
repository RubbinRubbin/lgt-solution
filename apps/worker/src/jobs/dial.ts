import type { Job } from 'bullmq';
import type pino from 'pino';
import { config } from '../config.js';

export interface DialJobData {
  internalCallId: string;
  scriptType: 'REFERRAL' | 'RIATTIVAZIONE' | 'WIN_BACK';
  attemptNumber: number;
}

/**
 * Job `calls.dial`: chiama l'API interna per avviare la chiamata outbound.
 * L'API instanzia il voice provider (ElevenLabs via SIP trunk DIDWW) e fa partire la chiamata.
 *
 * Retry automatico via BullMQ se il POST fallisce.
 */
export async function processDial(job: Job<DialJobData>, logger: pino.Logger): Promise<void> {
  const { internalCallId, attemptNumber } = job.data;
  logger.info({ internalCallId, attemptNumber, jobId: job.id }, 'dialing');

  const res = await fetch(`${config.PUBLIC_API_URL}/internal/calls/start`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-internal-token': config.INTERNAL_API_TOKEN,
    },
    body: JSON.stringify({ internalCallId }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`api /internal/calls/start failed (${res.status}): ${text}`);
  }
}
