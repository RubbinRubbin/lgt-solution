import type { FastifyPluginAsync } from 'fastify';
import twilio from 'twilio';
import { config } from '../config.js';

/**
 * Webhooks Twilio. Verifichiamo la firma X-Twilio-Signature per garantire
 * che la richiesta arrivi davvero da Twilio (anti-replay / spoof).
 *
 * NB: implementazione di stub. La logica completa (status callback, transfer,
 *     recording-status) viene popolata in Fase 1 / Fase 2.
 */
export const twilioRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('preHandler', async (req, reply) => {
    const signature = req.headers['x-twilio-signature'];
    if (typeof signature !== 'string') {
      return reply.code(401).send({ error: 'missing twilio signature' });
    }
    const url = `${config.PUBLIC_API_URL}${req.url}`;
    const body = (req.body as Record<string, string>) ?? {};
    const valid = twilio.validateRequest(config.TWILIO_AUTH_TOKEN, signature, url, body);
    if (!valid) {
      return reply.code(403).send({ error: 'invalid twilio signature' });
    }
  });

  app.post('/voice', async () => ({ ok: true, hint: 'stub voice webhook — to be implemented' }));
  app.post('/status', async () => ({ ok: true }));
  app.post('/recording', async () => ({ ok: true }));
};
