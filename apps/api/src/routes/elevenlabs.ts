import type { FastifyPluginAsync } from 'fastify';

/**
 * Webhooks ElevenLabs Conversational Agents.
 * Stub iniziale — l'handler completo (post-call summary, tool-call dispatch
 * verso il nostro backend) viene implementato in Fase 1.
 *
 * TODO Fase 1:
 *  - validare HMAC su X-Eleven-Signature
 *  - persistere conversation_id, transcript, recording_url
 *  - generare summary strutturato (CallSummary)
 *  - emit job "post-call.process" su BullMQ
 */
export const elevenlabsRoutes: FastifyPluginAsync = async (app) => {
  app.post('/post-call', async (req) => {
    app.log.info({ event: 'elevenlabs.post-call' }, 'webhook received');
    return { ok: true, hint: 'stub — Phase 1 implementation' };
  });

  app.post('/tool', async () => ({ ok: true, hint: 'stub agent tool dispatcher' }));
};
