import { createHmac, timingSafeEqual } from 'node:crypto';
import type { FastifyPluginAsync } from 'fastify';
import { prisma } from '@lgt/shared/db';
import { config } from '../config.js';
import { summarizeCall, type RawTranscriptTurn } from '../voice/post-call-summary.js';
import { getQueue, QUEUE_NAMES, type CalendarCreateEventJobData } from '../queue.js';

/**
 * Webhook ElevenLabs Conversational Agents.
 *
 * Eventi:
 *   /post-call    — chiamata terminata: arriva conversation_id, transcript, audio
 *   /tool         — tool call dall'agent (book_appointment, transfer_to_human, ecc.)
 *
 * Signature verification via X-Eleven-Signature (HMAC-SHA256 con
 * ELEVENLABS_WEBHOOK_SECRET configurato sul dashboard ElevenLabs).
 */

interface ElevenPostCallPayload {
  conversation_id: string;
  agent_id: string;
  status: string;
  transcript?: Array<{ role: 'agent' | 'user'; message: string; time_in_call_secs?: number }>;
  metadata?: {
    /** Le dynamic_variables che abbiamo passato in start outbound */
    conversation_initiation_client_data?: {
      dynamic_variables?: Record<string, string>;
    };
  };
  audio_url?: string;
}

interface ElevenToolPayload {
  conversation_id: string;
  agent_id: string;
  tool_name: 'book_appointment' | 'transfer_to_human' | 'mark_do_not_call' | 'request_callback';
  parameters: Record<string, unknown>;
  /** Le dynamic_variables (incluso internalCallId) */
  dynamic_variables?: Record<string, string>;
}

function verifyHmac(rawBody: string, signature: string | undefined, secret: string): boolean {
  if (!signature) return false;
  const expected = createHmac('sha256', secret).update(rawBody).digest('hex');
  const provided = signature.replace(/^sha256=/, '');
  if (provided.length !== expected.length) return false;
  try {
    return timingSafeEqual(Buffer.from(expected), Buffer.from(provided));
  } catch {
    return false;
  }
}

export const elevenlabsRoutes: FastifyPluginAsync = async (app) => {
  // raw body necessario per verifica HMAC
  app.addContentTypeParser(
    'application/json',
    { parseAs: 'string' },
    (_req, body, done) => {
      try {
        done(null, JSON.parse(body as string));
      } catch (err) {
        done(err as Error, undefined);
      }
    },
  );

  app.addHook('preHandler', async (req, reply) => {
    if (!config.ELEVENLABS_WEBHOOK_SECRET) return; // dev mode senza secret
    const sig = req.headers['x-eleven-signature'] as string | undefined;
    const raw = (req.body && typeof req.body === 'object'
      ? JSON.stringify(req.body)
      : '') as string;
    if (!verifyHmac(raw, sig, config.ELEVENLABS_WEBHOOK_SECRET)) {
      app.log.warn({ url: req.url }, 'invalid elevenlabs signature');
      return reply.code(403).send({ error: 'invalid signature' });
    }
  });

  app.post('/post-call', async (req, reply) => {
    const payload = req.body as ElevenPostCallPayload;
    const internalCallId =
      payload.metadata?.conversation_initiation_client_data?.dynamic_variables?.internalCallId;

    if (!internalCallId) {
      app.log.warn({ conv: payload.conversation_id }, 'post-call without internalCallId');
      return reply.code(400).send({ error: 'missing internalCallId' });
    }

    const call = await prisma.call.findUnique({
      where: { id: internalCallId },
      include: { contact: true },
    });
    if (!call) {
      app.log.warn({ internalCallId }, 'post-call: call not found in DB');
      return reply.code(404).send({ error: 'call not found' });
    }

    // 1. Persisti la trascrizione
    const turns: RawTranscriptTurn[] = (payload.transcript ?? []).map((t) => ({
      role: t.role,
      text: t.message,
      timestamp: t.time_in_call_secs != null ? `+${t.time_in_call_secs}s` : undefined,
    }));
    const fullText = turns.map((t) => `${t.role.toUpperCase()}: ${t.text}`).join('\n');

    await prisma.transcript.upsert({
      where: { callId: call.id },
      create: {
        callId: call.id,
        turns: turns as unknown as object,
        fullText,
      },
      update: {
        turns: turns as unknown as object,
        fullText,
      },
    });

    await prisma.call.update({
      where: { id: call.id },
      data: {
        elevenConversationId: payload.conversation_id,
        recordingUrl: payload.audio_url ?? call.recordingUrl,
      },
    });

    // 2. Genera summary con Claude (se ANTHROPIC_API_KEY è configurato)
    if (config.ANTHROPIC_API_KEY && turns.length > 0) {
      try {
        const summary = await summarizeCall(
          {
            transcript: turns,
            scriptType: 'REFERRAL', // TODO: persisteremo lo scriptType su Call quando lo iniziamo
            callerName: call.contact.firstName,
          },
          config.ANTHROPIC_API_KEY,
        );

        const outcomeMap: Record<string, string> = {
          APPOINTMENT_BOOKED: 'APPOINTMENT_BOOKED',
          INTERESTED_CALLBACK: 'INTERESTED_CALLBACK',
          NOT_INTERESTED: 'NOT_INTERESTED',
          WRONG_NUMBER: 'WRONG_NUMBER',
          DO_NOT_CALL: 'DO_NOT_CALL',
          TRANSFERRED_TO_HUMAN: 'TRANSFERRED_TO_HUMAN',
          NO_OUTCOME: 'NO_OUTCOME',
        };

        await prisma.call.update({
          where: { id: call.id },
          data: {
            summary: summary as unknown as object,
            outcome: (outcomeMap[summary.outcome] ?? 'NO_OUTCOME') as never,
          },
        });

        // Se l'agent ha fissato un appuntamento, crea l'Appointment + enqueue calendar job
        if (summary.outcome === 'APPOINTMENT_BOOKED' && summary.appointment) {
          const appt = await prisma.appointment.create({
            data: {
              callId: call.id,
              contactId: call.contactId,
              scheduledAt: new Date(summary.appointment.scheduledAt),
              durationMin: summary.appointment.durationMin,
              notes: summary.appointment.notes,
            },
          });
          const queue = getQueue(QUEUE_NAMES.CALENDAR_CREATE_EVENT, config.REDIS_URL);
          const data: CalendarCreateEventJobData = { appointmentId: appt.id };
          await queue.add('create', data, {
            attempts: 5,
            backoff: { type: 'exponential', delay: 5_000 },
          });
        }
      } catch (err) {
        app.log.error(
          { err: (err as Error).message, callId: call.id },
          'failed to summarize call',
        );
      }
    }

    return { ok: true };
  });

  app.post('/tool', async (req) => {
    const payload = req.body as ElevenToolPayload;
    const internalCallId = payload.dynamic_variables?.internalCallId;

    app.log.info(
      { tool: payload.tool_name, conv: payload.conversation_id, internalCallId },
      'agent tool called',
    );

    if (!internalCallId) return { ok: false, hint: 'missing internalCallId' };

    switch (payload.tool_name) {
      case 'mark_do_not_call':
        // TODO: aggiungere flag su Contact + creare AuditLog (Phase 2)
        return { ok: true };

      case 'request_callback':
        // TODO: enqueue recall a orario richiesto (Phase 2)
        return { ok: true };

      case 'book_appointment':
        // L'appuntamento viene creato dal /post-call sulla base del summary,
        // qui lo logghiamo solo. ElevenLabs ci darà conferma vocale al cliente.
        return { ok: true };

      case 'transfer_to_human':
        // TODO: chiamare voiceProvider.transferToHuman (Phase 2)
        return { ok: true };

      default:
        return { ok: false, hint: 'unknown tool' };
    }
  });
};
