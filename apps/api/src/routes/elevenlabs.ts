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

/**
 * Corpo del post-call. ATTENZIONE alla forma esatta: ElevenLabs incapsula tutto
 * in `{ type, event_timestamp, data: {...} }`, e `conversation_initiation_client_data`
 * è FRATELLO di `metadata`, non figlio. Leggerlo al livello sbagliato significa
 * `internalCallId` undefined → 400 su ogni singola chiamata (nessuna trascrizione,
 * nessun riepilogo, nessun appuntamento), e il bug si vede solo in produzione.
 * Doc: https://elevenlabs.io/docs/eleven-agents/workflows/post-call-webhooks
 */
interface ElevenPostCallData {
  conversation_id: string;
  agent_id: string;
  /** "done" | "failed" | ... */
  status?: string;
  transcript?: Array<{ role: 'agent' | 'user'; message: string; time_in_call_secs?: number }>;
  metadata?: {
    start_time_unix_secs?: number;
    call_duration_secs?: number;
    /** Costo in CREDITI ElevenLabs, non in centesimi di euro. */
    cost?: number;
    termination_reason?: string;
  };
  analysis?: {
    /** "success" | "failure" | "unknown" */
    call_successful?: string;
    transcript_summary?: string;
  };
  /** Le dynamic_variables che abbiamo passato in start outbound */
  conversation_initiation_client_data?: {
    dynamic_variables?: Record<string, string>;
  };
  audio_url?: string;
}

interface ElevenPostCallEnvelope {
  type?: string;
  event_timestamp?: number;
  data?: ElevenPostCallData;
}

/**
 * Estrae il payload utile dalla busta. Accetta anche la forma non incapsulata,
 * così un eventuale cambio di formato lato ElevenLabs non ci lascia a terra.
 */
function unwrapPostCall(body: unknown): ElevenPostCallData | undefined {
  const env = body as ElevenPostCallEnvelope | ElevenPostCallData | undefined;
  if (!env || typeof env !== 'object') return undefined;
  const withData = env as ElevenPostCallEnvelope;
  if (withData.data && typeof withData.data === 'object') return withData.data;
  const flat = env as ElevenPostCallData;
  return flat.conversation_id ? flat : undefined;
}

interface ElevenToolPayload {
  conversation_id: string;
  agent_id: string;
  tool_name: 'book_appointment' | 'transfer_to_human' | 'mark_do_not_call' | 'request_callback';
  parameters: Record<string, unknown>;
  /** Le dynamic_variables (incluso internalCallId) */
  dynamic_variables?: Record<string, string>;
}

type FinalCallStatus =
  | 'COMPLETED'
  | 'NO_ANSWER'
  | 'BUSY'
  | 'VOICEMAIL'
  | 'FAILED'
  | 'TRANSFERRED';

/**
 * Deduce lo stato finale della chiamata dal payload ElevenLabs.
 *
 * Il criterio di "non ha risposto" è l'assenza di turni utente: se dall'altra
 * parte nessuno ha mai parlato, o non hanno risposto o è partita la segreteria.
 * È volutamente conservativo — meglio richiamare una volta di troppo che
 * archiviare come "completata" una chiamata che il contatto non ha mai sentito.
 */
function deriveCallStatus(
  currentStatus: string,
  payload: ElevenPostCallData,
  userTurns: number,
): FinalCallStatus {
  // Il trasferimento a operatore è già stato registrato dal tool: non sovrascriverlo.
  if (currentStatus === 'TRANSFERRED') return 'TRANSFERRED';

  const reason = (payload.metadata?.termination_reason ?? '').toLowerCase();
  if (reason.includes('voicemail') || reason.includes('answering_machine')) return 'VOICEMAIL';
  if (reason.includes('busy')) return 'BUSY';
  if (reason.includes('no_answer') || reason.includes('noanswer')) return 'NO_ANSWER';

  if (payload.status === 'failed') return 'FAILED';
  if (userTurns === 0) return 'NO_ANSWER';
  return 'COMPLETED';
}

/**
 * Crea o aggiorna l'appuntamento della chiamata e accoda il job Google Calendar.
 *
 * Idempotente: `Appointment.callId` è unique, quindi se arriva prima il tool
 * `book_appointment` e poi il riepilogo post-call, il secondo aggiorna invece di
 * duplicare. Anche il job calendario è idempotente (usa `googleEventId`).
 */
async function ensureAppointment(args: {
  callId: string;
  contactId: string;
  scheduledAt: Date;
  durationMin?: number;
  notes?: string;
}): Promise<string> {
  const durationMin = args.durationMin ?? 30;
  const appt = await prisma.appointment.upsert({
    where: { callId: args.callId },
    create: {
      callId: args.callId,
      contactId: args.contactId,
      scheduledAt: args.scheduledAt,
      durationMin,
      notes: args.notes,
    },
    update: { scheduledAt: args.scheduledAt, durationMin, notes: args.notes },
  });
  const queue = getQueue(QUEUE_NAMES.CALENDAR_CREATE_EVENT, config.REDIS_URL);
  const data: CalendarCreateEventJobData = { appointmentId: appt.id };
  await queue.add('create', data, {
    attempts: 5,
    backoff: { type: 'exponential', delay: 5_000 },
  });
  return appt.id;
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

  // In produzione i secret sono obbligatori: senza, questi endpoint sarebbero
  // pubblici e non autenticati. Meglio rifiutare tutto e accorgersene subito
  // che accettare in chiaro payload che scrivono su DB.
  const isProd = config.NODE_ENV === 'production';
  if (isProd && (!config.ELEVENLABS_WEBHOOK_SECRET || !config.ELEVENLABS_TOOL_SECRET)) {
    app.log.error(
      'ELEVENLABS_WEBHOOK_SECRET/ELEVENLABS_TOOL_SECRET mancanti in produzione: webhook chiusi',
    );
  }

  // preHandler firma nativa ElevenLabs — SOLO post-call (i post-call sono firmati).
  const verifyPostCall = async (req: FastifyRequest, reply: import('fastify').FastifyReply) => {
    if (!config.ELEVENLABS_WEBHOOK_SECRET) {
      if (isProd) return reply.code(503).send({ error: 'webhook secret not configured' });
      return; // dev locale senza secret
    }
    const raw = (req as RawBodyRequest).rawBody ?? '';
    const sig = req.headers['elevenlabs-signature'] as string | undefined;
    if (!verifyElevenSignature(raw, sig, config.ELEVENLABS_WEBHOOK_SECRET)) {
      app.log.warn({ url: req.url }, 'invalid elevenlabs post-call signature');
      return reply.code(403).send({ error: 'invalid signature' });
    }
  };

  // preHandler shared secret — SOLO tool (i tool webhook NON sono firmati).
  const verifyToolSecret = async (req: FastifyRequest, reply: import('fastify').FastifyReply) => {
    if (!config.ELEVENLABS_TOOL_SECRET) {
      if (isProd) return reply.code(503).send({ error: 'tool secret not configured' });
      return; // dev locale senza secret
    }
    const provided = req.headers['x-tool-secret'];
    if (typeof provided !== 'string' || !safeStrEqual(provided, config.ELEVENLABS_TOOL_SECRET)) {
      app.log.warn({ url: req.url }, 'invalid or missing tool secret');
      return reply.code(403).send({ error: 'invalid tool secret' });
    }
  };

  app.post('/post-call', { preHandler: verifyPostCall }, async (req, reply) => {
    const payload = unwrapPostCall(req.body);
    if (!payload) {
      app.log.warn('post-call with malformed payload');
      return reply.code(400).send({ error: 'malformed payload' });
    }
    const internalCallId =
      payload.conversation_initiation_client_data?.dynamic_variables?.internalCallId;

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

    // 2. Chiudi il ciclo di vita della chiamata.
    // Senza questo lo status resta DIALING per sempre: la re-call non parte mai,
    // batch-dial salta il contatto come "già in corso" e in dashboard durata ed
    // esito restano vuoti.
    const durationSec = payload.metadata?.call_duration_secs ?? null;
    const startedUnix = payload.metadata?.start_time_unix_secs;
    const endedAt =
      startedUnix != null
        ? new Date((startedUnix + (durationSec ?? 0)) * 1000)
        : new Date();
    const userTurns = turns.filter((t) => t.role === 'user').length;
    const finalStatus = deriveCallStatus(call.status, payload, userTurns);

    await prisma.call.update({
      where: { id: call.id },
      data: {
        elevenConversationId: payload.conversation_id,
        recordingUrl: payload.audio_url ?? call.recordingUrl,
        status: finalStatus,
        endedAt,
        durationSec,
      },
    });

    // 3. Nessuna risposta → programma la re-call (deliverable "re-call automatica").
    // La policy (max 4 tentativi, backoff, fasce orarie) sta nel worker `calls.recall`.
    if (finalStatus === 'NO_ANSWER' || finalStatus === 'BUSY' || finalStatus === 'VOICEMAIL') {
      const queue = getQueue(QUEUE_NAMES.CALLS_RECALL, config.REDIS_URL);
      const data: CallRecallJobData = { internalCallId: call.id };
      await queue.add('recall', data, {
        attempts: 3,
        backoff: { type: 'exponential', delay: 5_000 },
      });
      app.log.info({ callId: call.id, finalStatus }, 'no answer — recall enqueued');
      return { ok: true, status: finalStatus, recallEnqueued: true };
    }

    // 4. Genera summary con Claude (se ANTHROPIC_API_KEY è configurato)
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
          await ensureAppointment({
            callId: call.id,
            contactId: call.contactId,
            scheduledAt: new Date(summary.appointment.scheduledAt),
            durationMin: summary.appointment.durationMin,
            notes: summary.appointment.notes,
          });
        }
      } catch (err) {
        app.log.error(
          { err: (err as Error).message, callId: call.id },
          'failed to summarize call',
        );
      }
    } else if (payload.analysis?.transcript_summary) {
      // Fallback senza ANTHROPIC_API_KEY: salva almeno il riepilogo che ElevenLabs
      // produce da sé, così la dashboard non resta vuota. L'outcome strutturato
      // (e quindi l'appuntamento dedotto dal testo) richiede comunque Claude.
      await prisma.call.update({
        where: { id: call.id },
        data: {
          summary: {
            source: 'elevenlabs',
            text: payload.analysis.transcript_summary,
            callSuccessful: payload.analysis.call_successful ?? null,
          } as unknown as object,
        },
      });
    }

    return { ok: true, status: finalStatus, durationSec };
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

      case 'book_appointment': {
        // L'appuntamento lo crea QUESTO tool, non il riepilogo post-call: il tool
        // riceve la data che il cliente ha confermato a voce, mentre il riepilogo
        // è una deduzione di un LLM e richiede ANTHROPIC_API_KEY. Farlo qui
        // significa che l'appuntamento esiste anche senza Claude configurato.
        const rawAt = payload.parameters.scheduledAt as string | undefined;
        if (!rawAt) return { ok: false, hint: 'missing scheduledAt' };
        const scheduledAt = new Date(rawAt);
        if (Number.isNaN(scheduledAt.getTime())) {
          app.log.warn({ callId: call.id, rawAt }, 'book_appointment: data non valida');
          return { ok: false, hint: 'invalid scheduledAt' };
        }

        const durationRaw = payload.parameters.durationMin;
        const durationMin =
          typeof durationRaw === 'number' && durationRaw > 0 ? Math.round(durationRaw) : 30;

        const appointmentId = await ensureAppointment({
          callId: call.id,
          contactId: call.contactId,
          scheduledAt,
          durationMin,
          notes: payload.parameters.notes as string | undefined,
        });

        await prisma.call.update({
          where: { id: call.id },
          data: { outcome: 'APPOINTMENT_BOOKED' },
        });

        app.log.info({ callId: call.id, appointmentId, scheduledAt }, 'appointment booked');
        return { ok: true, appointmentId, scheduledAt: scheduledAt.toISOString() };
      }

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
