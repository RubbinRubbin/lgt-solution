import { createHmac, timingSafeEqual } from 'node:crypto';
import type { FastifyPluginAsync, FastifyRequest } from 'fastify';
import { prisma } from '@lgt/shared/db';
import { config } from '../config.js';
import { summarizeCall, type RawTranscriptTurn } from '../voice/post-call-summary.js';
import {
  getQueue,
  QUEUE_NAMES,
  type CalendarCreateEventJobData,
  type CallRecallJobData,
} from '../queue.js';

/**
 * Webhook ElevenLabs Conversational Agents.
 *
 * Eventi:
 *   /post-call    — chiamata terminata: arriva conversation_id, transcript, audio
 *   /tool         — tool call dall'agent (book_appointment, mark_do_not_call, ecc.)
 *
 * Sicurezza — DUE meccanismi diversi perché ElevenLabs firma solo i post-call:
 *   - /post-call  → firma HMAC nativa ElevenLabs. Header `ElevenLabs-Signature`
 *                   nel formato `t=<unix_ts>,v0=<hmac_sha256_hex>` calcolato su
 *                   `"<t>.<raw_body>"` con ELEVENLABS_WEBHOOK_SECRET. Include
 *                   protezione replay (tolleranza 30 min).
 *   - /tool       → i tool webhook NON sono firmati da ElevenLabs. Li proteggiamo
 *                   con uno shared secret in header `X-Tool-Secret`, configurato
 *                   in `api_schema.request_headers` di ogni tool.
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

/** Request con raw body catturato dal content-type parser (per verifica firma). */
type RawBodyRequest = FastifyRequest & { rawBody?: string };

/**
 * Verifica la firma nativa ElevenLabs sul webhook post-call.
 * Header: `t=<unix_ts>,v0=<hmac_sha256_hex(`<t>.<raw_body>`)>`.
 */
function verifyElevenSignature(
  rawBody: string,
  header: string | undefined,
  secret: string,
): boolean {
  if (!header) return false;
  const parts = header.split(',').map((p) => p.trim());
  const tPart = parts.find((p) => p.startsWith('t='));
  const vPart = parts.find((p) => p.startsWith('v0='));
  if (!tPart || !vPart) return false;

  const timestamp = tPart.slice(2);
  const provided = vPart.slice(3);

  // Replay protection: rifiuta timestamp fuori da ±30 min.
  const ts = Number(timestamp);
  if (!Number.isFinite(ts)) return false;
  const nowSec = Date.now() / 1000;
  if (Math.abs(nowSec - ts) > 30 * 60) return false;

  const expected = createHmac('sha256', secret).update(`${timestamp}.${rawBody}`).digest('hex');
  if (provided.length !== expected.length) return false;
  try {
    return timingSafeEqual(Buffer.from(expected), Buffer.from(provided));
  } catch {
    return false;
  }
}

/** Confronto timing-safe fra stringhe (per lo shared secret dei tool). */
function safeStrEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) return false;
  try {
    return timingSafeEqual(ab, bb);
  } catch {
    return false;
  }
}

export const elevenlabsRoutes: FastifyPluginAsync = async (app) => {
  // Cattura il raw body ESATTO (non ri-serializzato) per la verifica HMAC.
  app.addContentTypeParser(
    'application/json',
    { parseAs: 'string' },
    (req, body, done) => {
      (req as RawBodyRequest).rawBody = body as string;
      try {
        done(null, JSON.parse(body as string));
      } catch (err) {
        done(err as Error, undefined);
      }
    },
  );

  // preHandler firma nativa ElevenLabs — SOLO post-call (i post-call sono firmati).
  const verifyPostCall = async (req: FastifyRequest, reply: import('fastify').FastifyReply) => {
    if (!config.ELEVENLABS_WEBHOOK_SECRET) return; // dev mode senza secret
    const raw = (req as RawBodyRequest).rawBody ?? '';
    const sig = req.headers['elevenlabs-signature'] as string | undefined;
    if (!verifyElevenSignature(raw, sig, config.ELEVENLABS_WEBHOOK_SECRET)) {
      app.log.warn({ url: req.url }, 'invalid elevenlabs post-call signature');
      return reply.code(403).send({ error: 'invalid signature' });
    }
  };

  // preHandler shared secret — SOLO tool (i tool webhook NON sono firmati).
  const verifyToolSecret = async (req: FastifyRequest, reply: import('fastify').FastifyReply) => {
    if (!config.ELEVENLABS_TOOL_SECRET) return; // dev mode senza secret
    const provided = req.headers['x-tool-secret'];
    if (typeof provided !== 'string' || !safeStrEqual(provided, config.ELEVENLABS_TOOL_SECRET)) {
      app.log.warn({ url: req.url }, 'invalid or missing tool secret');
      return reply.code(403).send({ error: 'invalid tool secret' });
    }
  };

  app.post('/post-call', { preHandler: verifyPostCall }, async (req, reply) => {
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
        const callWithList = await prisma.call.findUnique({
          where: { id: call.id },
          include: { contact: { include: { list: true } } },
        });
        const scriptType = callWithList?.contact.list.type ?? 'REFERRAL';
        const summary = await summarizeCall(
          {
            transcript: turns,
            scriptType,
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

  app.post('/tool', { preHandler: verifyToolSecret }, async (req) => {
    const payload = req.body as ElevenToolPayload;
    const internalCallId = payload.dynamic_variables?.internalCallId;

    app.log.info(
      { tool: payload.tool_name, conv: payload.conversation_id, internalCallId },
      'agent tool called',
    );

    if (!internalCallId) return { ok: false, hint: 'missing internalCallId' };

    const call = await prisma.call.findUnique({
      where: { id: internalCallId },
      include: { contact: true },
    });
    if (!call) return { ok: false, hint: 'call not found' };

    switch (payload.tool_name) {
      case 'mark_do_not_call': {
        const reason =
          (payload.parameters.reason as string | undefined) ?? 'Richiesta dal cliente';
        await prisma.contact.update({
          where: { id: call.contactId },
          data: { doNotCall: true, dncReason: reason, dncAt: new Date() },
        });
        await prisma.auditLog.create({
          data: {
            action: 'contact.do_not_call',
            entity: 'Contact',
            entityId: call.contactId,
            payload: { reason, source: 'voice_agent_tool', conversation: payload.conversation_id },
          },
        });
        return { ok: true };
      }

      case 'request_callback': {
        // Il cliente ha chiesto un richiamo: parametro `at` ISO 8601, oppure mancante (default: domani)
        const at = payload.parameters.at as string | undefined;
        const callbackAt = at ? new Date(at) : new Date(Date.now() + 24 * 3_600_000);
        const queue = getQueue(QUEUE_NAMES.CALLS_RECALL, config.REDIS_URL);
        const data: CallRecallJobData = { internalCallId: call.id };
        await queue.add('recall', data, {
          delay: Math.max(0, callbackAt.getTime() - Date.now()),
          attempts: 3,
          backoff: { type: 'exponential', delay: 5_000 },
        });
        await prisma.call.update({
          where: { id: call.id },
          data: { outcome: 'INTERESTED_CALLBACK' },
        });
        return { ok: true, callbackAt };
      }

      case 'book_appointment':
        // L'Appointment viene creato in /post-call dal summary strutturato.
        // Qui logghiamo solo per analytics: ElevenLabs ha già confermato vocalmente.
        return { ok: true };

      case 'transfer_to_human': {
        // Il bridge vero verso l'operatore è gestito NATIVAMENTE da ElevenLabs
        // (system tool `transfer_to_number` configurato sull'agent con il numero
        // operatore). Qui registriamo solo lo stato lato DB per analytics.
        await prisma.call.update({
          where: { id: call.id },
          data: {
            transferredAt: new Date(),
            status: 'TRANSFERRED',
            outcome: 'TRANSFERRED_TO_HUMAN',
          },
        });
        return { ok: true };
      }

      default:
        return { ok: false, hint: 'unknown tool' };
    }
  });
};
