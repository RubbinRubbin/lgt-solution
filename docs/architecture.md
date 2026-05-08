# Architettura — LGT Solutions

## Vista d'insieme

```
                     ┌─────────────────────────────────┐
                     │   Twilio (numero IT, PSTN)      │
                     └────────────┬────────────────────┘
                                  │
                                  ▼
              ┌────────────────────────────────────┐
              │  ElevenLabs Conversational Agent   │
              │  (voce clonata Giuseppe, IT,       │
              │   STT + LLM + TTS integrati)       │
              └────────────┬───────────────────────┘
                           │ tool calls + post-call webhook
                           ▼
              ┌────────────────────────────┐
              │   API (Fastify, Node 22)   │
              │   - webhook Twilio         │
              │   - webhook ElevenLabs     │
              │   - REST per dashboard     │
              │   - Google Calendar        │
              └─────────┬─────────┬────────┘
                        │         │
            BullMQ jobs │         │ Prisma
                        ▼         ▼
              ┌──────────┐  ┌───────────┐
              │  Worker  │  │ Postgres  │
              │ (BullMQ) │  │  (Railway)│
              └──────────┘  └───────────┘

              ┌─────────────────────────────────┐
              │  Dashboard (Next.js 15)         │
              │  - Auth.js v5 (Google + Resend) │
              │  - RBAC (ADMIN/OPERATORE/VIEWER)│
              │  - Upload CSV, KPI, transcripts │
              └─────────────────────────────────┘
```

## Decisioni chiave

### 1. Voice agent: ElevenLabs Conversational Agents
Confrontati Vapi, Retell, Bland AI, ElevenLabs (tutti enterprise-tier 1).
Scelto ElevenLabs per:
- Voice cloning di qualità superiore (italiano nativo, espressività)
- Pipeline integrata STT+LLM+TTS con latenza <600ms
- Integrazione Twilio nativa documentata
- Per-minute pricing trasparente direttamente sull'account del cliente

Il **codice di orchestrazione** (dialer, lettura CSV, transfer, calendar, dashboard,
automazioni) è 100% proprietario in TypeScript: nessun lock-in con Altalogik.

### 2. Backend Node.js + TypeScript
Un linguaggio dal frontend al worker. Streaming WebSocket nativo per Twilio Media Streams.

### 3. Monorepo pnpm + turborepo
Pacchetti condivisi (Prisma client, schemi zod, env validation, encryption helpers)
sono in `packages/shared`. I tre servizi (`apps/dashboard`, `apps/api`, `apps/worker`)
si deployano indipendentemente su Railway.

### 4. Postgres come unica fonte di verità
Un solo DB, schema gestito con Prisma migrations.
Redis è solo cache/queue (BullMQ), non per dati persistenti.

### 5. Field-level encryption per PII
Telefoni, email, codici fiscali sono crittografati lato app (AES-256-GCM)
prima della scrittura in DB. Hash deterministico SHA-256 affianco per lookup/dedup.

## Mapping moduli del preventivo → componenti

| Modulo preventivo | Componenti |
|---|---|
| **Voce clonata + script** | `apps/api/src/routes/elevenlabs.ts`, ElevenLabs Agent config |
| **Lettura CSV referente dinamico** | `apps/dashboard/app/dashboard/lists/*`, `apps/worker` |
| **Gestione obiezioni energetico** | ElevenLabs system prompt + knowledge base |
| **Fissaggio appuntamento Google Calendar** | `apps/api` Google Calendar tool, esposto come ElevenLabs tool |
| **Transfer operatore umano** | Twilio conference + `apps/api/src/routes/twilio.ts` |
| **Re-call automatica** | `apps/worker` (BullMQ delayed jobs) |
| **Trascrizione + summary** | `apps/api` post-call webhook, salvato in `Transcript` |
| **Dashboard brandizzata** | `apps/dashboard` (Next.js 15 + Auth.js) |
| **Revisione bollette** | `apps/api` parser PDF con Claude Sonnet 4.6 |
| **Solleciti** | `apps/worker` (Resend + Twilio Messaging) |
| **Cybersecurity** | Helmet, CORS, rate limit, signature verify, AEAD encryption, audit log, RBAC |
