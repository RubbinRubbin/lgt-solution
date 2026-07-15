import { z } from 'zod';

/**
 * Env validation a 2 livelli:
 *   - core: sempre richiesto (DB, Redis, encryption key)
 *   - feature: opzionale → quando manca, il provider corrispondente
 *     fallback a un mock (utile in dev senza credenziali reali).
 *
 * Validare e usare via getCoreEnv() / getApiEnv().
 */

const coreSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.string().url(),
  DIRECT_URL: z.string().url().optional(),
  REDIS_URL: z.string().url(),
  ENCRYPTION_KEY: z
    .string()
    .regex(/^[0-9a-fA-F]{64}$/, 'ENCRYPTION_KEY must be 32 bytes (64 hex chars)'),
});

const apiSchema = coreSchema.extend({
  PORT: z.coerce.number().int().positive().default(4000),
  PUBLIC_API_URL: z.string().url().default('http://localhost:4000'),
  PUBLIC_DASHBOARD_URL: z.string().url().default('http://localhost:3000'),
  // Tutto ciò che è feature: optional. Provider corrispondenti fanno fallback a mock.
  ELEVENLABS_API_KEY: z.string().optional(),
  ELEVENLABS_AGENT_ID: z.string().optional(),
  ELEVENLABS_VOICE_ID: z.string().optional(),
  /** Secret HMAC del webhook post-call (generato da ElevenLabs quando crei
   *  il webhook nel dashboard → Conversational AI → Settings → Webhooks). */
  ELEVENLABS_WEBHOOK_SECRET: z.string().optional(),
  /** Shared secret per i tool webhook (header X-Tool-Secret): i tool webhook
   *  ElevenLabs NON sono firmati, quindi li proteggiamo con un header segreto
   *  configurato in api_schema.request_headers di ogni tool. */
  ELEVENLABS_TOOL_SECRET: z.string().optional(),
  /** ID generato da ElevenLabs quando importi il numero DIDWW come SIP trunk.
   *  Richiesto dall'API "Outbound call via SIP trunk" — senza, il POST a
   *  /v1/convai/sip-trunk/outbound-call risponde 400. Lo trovi nel dashboard
   *  ElevenLabs → Phone Numbers → (numero importato) → ID. */
  ELEVENLABS_AGENT_PHONE_NUMBER_ID: z.string().optional(),
  ANTHROPIC_API_KEY: z.string().optional(),
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  RESEND_API_KEY: z.string().optional(),
  RESEND_FROM_EMAIL: z.string().email().optional(),
  SENTRY_DSN: z.string().url().optional(),
  /** Token shared per chiamate interne worker→api (/internal/calls/*). */
  INTERNAL_API_TOKEN: z.string().min(16).optional(),
  /** Numero operatore default cui trasferire le chiamate "lead caldo". E.164. */
  DEFAULT_OPERATOR_PHONE: z
    .string()
    .regex(/^\+[1-9]\d{1,14}$/, 'DEFAULT_OPERATOR_PHONE must be E.164 (es. +393331234567)')
    .optional(),
  /** Forza mock anche se le creds reali sono presenti (per test E2E). */
  FORCE_MOCK_VOICE: z
    .union([z.literal('true'), z.literal('false'), z.literal('1'), z.literal('0')])
    .optional()
    .transform((v) => v === 'true' || v === '1'),
});

export type CoreEnv = z.infer<typeof coreSchema>;
export type ApiEnv = z.infer<typeof apiSchema>;

let _core: CoreEnv | undefined;
let _api: ApiEnv | undefined;

export function loadBaseEnv(): CoreEnv {
  if (!_core) _core = coreSchema.parse(process.env);
  return _core;
}

export function loadApiEnv(): ApiEnv {
  if (!_api) _api = apiSchema.parse(process.env);
  return _api;
}

/** Helper per testare se un provider è "configurato" (ha le creds richieste). */
export function isProviderConfigured(env: ApiEnv, provider: 'elevenlabs' | 'anthropic' | 'google' | 'resend'): boolean {
  if (env.FORCE_MOCK_VOICE && provider === 'elevenlabs') return false;
  switch (provider) {
    case 'elevenlabs':
      // Per originare chiamate reali via SIP trunk serve anche il phone number id.
      return Boolean(
        env.ELEVENLABS_API_KEY && env.ELEVENLABS_AGENT_ID && env.ELEVENLABS_AGENT_PHONE_NUMBER_ID,
      );
    case 'anthropic':
      return Boolean(env.ANTHROPIC_API_KEY);
    case 'google':
      return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
    case 'resend':
      return Boolean(env.RESEND_API_KEY && env.RESEND_FROM_EMAIL);
  }
}
