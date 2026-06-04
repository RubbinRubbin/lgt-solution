import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { prisma } from '@lgt/shared/db';
import { decrypt } from '@lgt/shared/encryption';
import { getVoiceProvider } from '../voice/index.js';
import { config } from '../config.js';

/**
 * Endpoint interni chiamati dal worker (BullMQ) per avviare chiamate / transfer / hangup.
 * Protetti via shared secret in header `x-internal-token`.
 */

const startSchema = z.object({
  internalCallId: z.string().cuid(),
});

const transferSchema = z.object({
  twilioCallSid: z.string().min(1),
  operatorE164: z.string().min(8),
});

const hangupSchema = z.object({
  twilioCallSid: z.string().min(1),
});

export const internalCallsRoutes: FastifyPluginAsync = async (app) => {
  if (!config.INTERNAL_API_TOKEN) {
    app.log.warn('INTERNAL_API_TOKEN non configurato: tutte le richieste /internal/calls verranno rifiutate');
  }
  app.addHook('preHandler', async (req, reply) => {
    const tok = req.headers['x-internal-token'];
    if (!config.INTERNAL_API_TOKEN || tok !== config.INTERNAL_API_TOKEN) {
      return reply.code(401).send({ error: 'unauthorized' });
    }
  });

  app.post('/start', async (req, reply) => {
    const parsed = startSchema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });

    const call = await prisma.call.findUnique({
      where: { id: parsed.data.internalCallId },
      include: { contact: { include: { list: true } } },
    });
    if (!call) return reply.code(404).send({ error: 'call not found' });
    if (call.twilioCallSid) {
      return reply.code(409).send({ error: 'call already started', twilioCallSid: call.twilioCallSid });
    }

    const phoneE164 = decrypt(call.contact.phoneEnc);

    const provider = getVoiceProvider(config, app.log);
    const result = await provider.startOutboundCall({
      internalCallId: call.id,
      toE164: phoneE164,
      scriptType: call.contact.list.type,
      vars: {
        firstName: call.contact.firstName,
        referrerName: call.contact.referrerName ?? undefined,
        agentName: 'Giuseppe',
      },
      statusCallbackUrl: `${config.PUBLIC_API_URL}/webhooks/twilio/status`,
    });

    await prisma.call.update({
      where: { id: call.id },
      data: {
        twilioCallSid: result.twilioCallSid,
        elevenConversationId: result.elevenConversationId,
        status: 'DIALING',
        startedAt: new Date(),
      },
    });

    return { ok: true, twilioCallSid: result.twilioCallSid };
  });

  app.post('/transfer', async (req, reply) => {
    const parsed = transferSchema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
    const provider = getVoiceProvider(config, app.log);
    await provider.transferToHuman(parsed.data);
    await prisma.call
      .update({
        where: { twilioCallSid: parsed.data.twilioCallSid },
        data: { transferredAt: new Date(), status: 'TRANSFERRED' },
      })
      .catch(() => undefined);
    return { ok: true };
  });

  app.post('/hangup', async (req, reply) => {
    const parsed = hangupSchema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
    const provider = getVoiceProvider(config, app.log);
    await provider.hangup(parsed.data.twilioCallSid);
    return { ok: true };
  });
};
