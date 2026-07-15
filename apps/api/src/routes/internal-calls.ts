import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { prisma } from '@lgt/shared/db';
import { decrypt } from '@lgt/shared/encryption';
import { getVoiceProvider } from '../voice/index.js';
import { config } from '../config.js';

/**
 * Endpoint interni chiamati dal worker (BullMQ) per avviare chiamate.
 * Protetti via shared secret in header `x-internal-token`.
 *
 * Il warm transfer non ha più un endpoint dedicato: lo gestisce ElevenLabs
 * nativamente (system tool `transfer_to_number` sull'agent).
 */

const startSchema = z.object({
  internalCallId: z.string().cuid(),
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
    if (call.providerCallId) {
      return reply.code(409).send({ error: 'call already started', providerCallId: call.providerCallId });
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
    });

    await prisma.call.update({
      where: { id: call.id },
      data: {
        providerCallId: result.providerCallId,
        elevenConversationId: result.conversationId,
        status: 'DIALING',
        startedAt: new Date(),
      },
    });

    return { ok: true, providerCallId: result.providerCallId };
  });
};
