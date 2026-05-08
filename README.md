# LGT Solutions — Sistema AI Vocale + Dashboard + Automazione

Sistema integrato per LGT Solutions (Consulenza Energetica e Tutela Clienti):

1. **Modulo 1** — Agente AI vocale outbound con voce clonata (ElevenLabs Conversational Agents + Twilio)
2. **Dashboard di controllo** brandizzata LGT (Next.js 15)
3. **Modulo Automazione** — revisione bollette + solleciti (Claude + Resend + Twilio SMS)

Codice sorgente proprietario del cliente. Cybersecurity integrata su tutti i flussi.

## Architettura

```
luzzi/
├── apps/
│   ├── dashboard/   # Next.js 15 — UI brandizzata LGT (Auth.js, RBAC)
│   ├── api/         # Fastify — webhook Twilio/ElevenLabs, REST API, Calendar
│   └── worker/      # BullMQ — recall logic, batch dialer, solleciti
└── packages/
    ├── shared/      # Prisma schema, zod schemas, env validation, utility types
    └── tsconfig/    # Shared TypeScript configs
```

## Stack tecnologico

| Layer | Tool |
|---|---|
| Voice (clone + STT + LLM + TTS) | ElevenLabs Conversational Agents |
| Telefonia | Twilio Voice + Programmable Messaging |
| Frontend | Next.js 15, React 19, Tailwind 4, shadcn/ui |
| Backend API | Fastify 5 + TypeScript |
| Worker / Job queue | BullMQ + Redis |
| Database | PostgreSQL + Prisma 6 |
| Auth | Auth.js v5 (Google OAuth + magic link) |
| Bill parsing | Claude Sonnet 4.6 (PDF input nativo) |
| Email | Resend |
| Calendar | Google Calendar API |
| Monitoring | Sentry |
| Deploy | Railway (3 services + Postgres + Redis managed) |

## Sviluppo locale

### Prerequisiti

- Node.js >= 20.18
- pnpm >= 11
- Docker (per Postgres + Redis locali) **oppure** istanze gestite

### Setup

```bash
# Installa dipendenze
pnpm install

# Crea .env dal template
cp .env.example .env
# … compila i valori

# Genera client Prisma + applica schema
pnpm db:push

# Avvia tutti i servizi in dev
pnpm dev
```

URL locali:

- Dashboard: http://localhost:3000
- API: http://localhost:4000
- Prisma Studio: `pnpm db:studio`

## Sicurezza

- TLS ovunque, encryption at rest su Postgres
- Crittografia field-level su PII (telefoni, email, codici fiscali)
- Secrets esclusivamente in variabili d'ambiente (mai nel codice)
- Audit log per ogni azione amministrativa
- RBAC: `admin`, `operatore`, `viewer`
- Rate limiting + signature verification webhook (Twilio + ElevenLabs)
- PII redaction nei log
- Backup giornalieri Postgres con retention 30 giorni
- GDPR: data retention policy, export/delete su richiesta

## Deploy

Vedi `docs/deploy.md` (Railway + GitHub Actions).

## Licenza

Codice proprietario di LGT Solutions. Tutti i diritti riservati.
