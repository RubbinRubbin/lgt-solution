import type { FastifyPluginAsync } from 'fastify';
import twilio from 'twilio';
import { prisma } from '@lgt/shared/db';
import { config } from '../config.js';

/**
 * Webhook Twilio. Eventi gestiti:
 *   - /status   — call status callback (queued, ringing, in-progress, completed, busy, no-answer, failed)
 *   - /recording— recording disponibile (URL Twilio)
 *
 * La signature `X-Twilio-Signature` viene verificata su tutte le rotte.
 */
export const twilioRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('preHandler', async (req, reply) => {
    // In mock mode (no creds), skip signature verification
    if (!config.TWILIO_AUTH_TOKEN) return;

    const signature = req.headers['x-twilio-signature'];
    if (typeof signature !== 'string') {
      return reply.code(401).send({ error: 'missing twilio signature' });
    }
    const url = `${config.PUBLIC_API_URL}${req.url}`;
    const body = (req.body as Record<string, string>) ?? {};
    const valid = twilio.validateRequest(config.TWILIO_AUTH_TOKEN, signature, url, body);
    if (!valid) {
      app.log.warn({ url, sig: signature.slice(0, 8) }, 'invalid twilio signature');
      return reply.code(403).send({ error: 'invalid twilio signature' });
    }
  });

  // Status callback. Twilio invia POST con CallSid, CallStatus, CallDuration, ecc.
  app.post('/status', async (req) => {
    const body = req.body as Record<string, string | undefined>;
    const sid = body.CallSid;
    const status = body.CallStatus ?? ''; // 'queued'|'ringing'|'in-progress'|'completed'|'busy'|'no-answer'|'failed'|'canceled'
    const duration = body.CallDuration ? parseInt(body.CallDuration, 10) : undefined;

    if (!sid) return { ok: false, hint: 'missing CallSid' };

    const mapping: Record<string, string> = {
      queued: 'QUEUED',
      ringing: 'DIALING',
      'in-progress': 'IN_PROGRESS',
      completed: 'COMPLETED',
      busy: 'BUSY',
      'no-answer': 'NO_ANSWER',
      failed: 'FAILED',
      canceled: 'FAILED',
    };
    const dbStatus = mapping[status];
    if (!dbStatus) {
      app.log.warn({ status, sid }, 'unknown twilio call status');
      return { ok: true, ignored: true };
    }

    const updates: Record<string, unknown> = { status: dbStatus };
    if (duration !== undefined) updates.durationSec = duration;
    if (status === 'in-progress' && !updates.startedAt) updates.startedAt = new Date();
    if (['completed', 'busy', 'no-answer', 'failed', 'canceled'].includes(status)) {
      updates.endedAt = new Date();
    }

    await prisma.call
      .update({ where: { twilioCallSid: sid }, data: updates })
      .catch((err: Error) => {
        app.log.warn({ sid, err: err.message }, 'call not found for status update');
      });

    return { ok: true };
  });

  app.post('/recording', async (req) => {
    const body = req.body as Record<string, string>;
    const sid = body.CallSid;
    const url = body.RecordingUrl;
    if (!sid || !url) return { ok: false };
    await prisma.call
      .update({ where: { twilioCallSid: sid }, data: { recordingUrl: url } })
      .catch(() => undefined);
    return { ok: true };
  });
};
