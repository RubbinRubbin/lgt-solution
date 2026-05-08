# Hardening & Security checklist — LGT Solutions

Riferimento operativo per il pre-go-live. Da rivedere ad ogni release maggiore.

## OWASP Top 10 — applicabilità

| # | Voce | Mitigazione attuale |
|---|---|---|
| A01 | Broken Access Control | Auth.js v5 con session DB-backed, RBAC server-side (`@/lib/rbac`), middleware redirect |
| A02 | Cryptographic Failures | TLS end-to-end, AES-256-GCM field-level su PII, secrets solo via env Railway |
| A03 | Injection | Prisma ORM (parametrized), input validation con zod ovunque |
| A04 | Insecure Design | Mock voice provider per dev, separation API/Worker/Dashboard, audit log |
| A05 | Security Misconfiguration | Helmet, CORS strict, rate limit (Fastify), HSTS+nosniff+frame-deny headers |
| A06 | Vulnerable Components | pnpm audit nel CI (TODO: aggiungere step), dependabot consigliato su GitHub |
| A07 | Auth Failures | Magic link via Resend + Google OAuth, no password locale, session 30gg |
| A08 | Data Integrity | Webhook signature verify (Twilio + HMAC ElevenLabs), audit trail |
| A09 | Logging Failures | pino strutturato, PII redaction, Sentry error tracking |
| A10 | SSRF | Niente input utente che diventa URL di fetch lato backend |

## Pre-go-live checklist

### Account & secrets
- [ ] `AUTH_SECRET`, `ENCRYPTION_KEY`, `INTERNAL_API_TOKEN`, `ELEVENLABS_WEBHOOK_SECRET` generati con `openssl rand` (mai derivati da string statiche)
- [ ] Twilio account upgraded (non trial), numero IT verificato
- [ ] ElevenLabs Tier 1+, agent configurato con voice clone Giuseppe
- [ ] Anthropic API key (per Claude bills + summaries)
- [ ] Google OAuth credentials (Calendar scope autorizzato)
- [ ] Resend dominio verificato (DKIM + SPF + DMARC)
- [ ] Sentry DSN attivo per api + worker + dashboard

### Database
- [ ] Postgres su Railway region `eu-west` (GDPR)
- [ ] Backup giornaliero attivo (default Railway)
- [ ] Test di restore eseguito almeno una volta
- [ ] Schema migrato con `prisma migrate deploy` (NON `db push` in prod)

### Network & app
- [ ] HTTPS forzato (Railway lo fa)
- [ ] `PUBLIC_API_URL` e `PUBLIC_DASHBOARD_URL` puntano ai domini Railway / custom
- [ ] CORS dashboard → api whitelisted
- [ ] Rate limit api: 200 req/min per IP attivo
- [ ] Webhook Twilio + ElevenLabs configurati con signature verify

### GDPR
- [ ] Privacy policy interna pubblicata (link signin page)
- [ ] Liberatoria + opt-out script vocale registrati nei primi 5 secondi della call
- [ ] Endpoint `/api/account/export` e `/account/delete` implementati e testati (TODO Phase 5+)
- [ ] Data retention: trascrizioni 12 mesi, audio 6 mesi, audit log 24 mesi

### Tests & CI
- [ ] `pnpm test` verde (42 unit test su shared logic)
- [ ] `pnpm typecheck` verde su tutti i 5 pacchetti
- [ ] `pnpm build` produce artifact deployabili (4 servizi)
- [ ] CI workflow `.github/workflows/ci.yml` attivo (richiede token con scope `workflow` — vedi `docs/ci-workflow.yml.template`)

### Operativo
- [ ] Dashboard caricabile su mobile + desktop, fonts Google in cache
- [ ] Login Google funziona end-to-end
- [ ] Upload CSV con CSV reale di test → contatti creati cifrati
- [ ] Chiamata pilota outbound → trascrizione + summary salvati
- [ ] Upload PDF bolletta sintetica → estrazione campi → reminder schedulati
- [ ] Email sollecito ricevuto da indirizzo di test

### Runbook handover (per Giuseppe / staff LGT)
- [ ] README pubblico con architettura
- [ ] `RAILWAY.md` per deploy
- [ ] `docs/architecture.md`, `docs/security.md`, `docs/deploy.md`
- [ ] Lista contatti di emergenza Altalogik (canale supporto)

## Threat model — rischi noti & rifiuti

| Rischio | Probabilità | Impatto | Mitigazione |
|---|---|---|---|
| Voice cloning reuse abuso | Bassa | Alto | ElevenLabs term di servizio, voice clone solo dietro consent esplicito di Giuseppe; account su sua titolarità |
| Database leak PII | Bassa | Alto | AEAD field-level (chiave separata da DB), backup cifrati, accesso DB ristretto a Railway team |
| Webhook spoofing → calls fasulle | Media | Medio | Signature verify Twilio + HMAC ElevenLabs sempre attivi |
| Numero IT bloccato per spam | Media | Medio | Rate limit, opt-out automatico (mark_do_not_call), liberatoria all'inizio chiamata |
| Costo runaway ElevenLabs | Media | Medio | Cliente ha visibilità diretta (account suo); soft-cap configurabile su batch-dial (callsPerMinute) |
| LLM hallucination su summary | Media | Basso | Schema zod strict, fallback su NO_OUTCOME, review umana se needed |
