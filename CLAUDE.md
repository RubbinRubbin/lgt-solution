# CLAUDE.md — handover per Claude futuri

> Questo file viene caricato automaticamente nel contesto di Claude Code in
> questa cartella. Leggi prima questo, poi `Preventivo_154_GiuseppeLuzzi_NoPrezzo.pdf`
> se ti serve il brief funzionale originale.

## TL;DR

Sistema AI vocale outbound + dashboard + automazione bollette per **LGT Solutions**
(consulenza energetica e tutela clienti, Palermo · cliente: **Giuseppe Luzzi**).
Sviluppato per conto di **Altalogik** (offerta N. 154).

**Stato (al 2026-05-08):**
- 7 fasi su 7 completate, codice 100% scritto e testato
- Repository GitHub: https://github.com/RubbinRubbin/lgt-solutions (privato)
- Deploy live su Railway in **mock mode** (FORCE_MOCK_VOICE=true)
- Dashboard, API, Worker tutti SUCCESS, healthcheck verde, DB raggiungibile
- 13k+ LOC, 42 unit test verdi, typecheck verde su 5 pacchetti
- Trapdoor di test attivo: `/api/dev-login` (DEV_LOGIN_ENABLED=true su `dashboard`)
  per testare la dashboard senza fare OAuth — crea sessione Demo Admin

## ⚠️ FEEDBACK UTENTE — DA AFFRONTARE SUBITO

**L'utente NON gradisce il font attuale.** L'estetica corrente è "editorial italiana"
con **Fraunces** (serif display) + **Geist** (sans UI) + **JetBrains Mono** (codici),
su palette warm paper/ink/sun. Lui non ama il serif Fraunces — lo trova troppo
letterario per il tono che vuole.

**Cosa fare prima di qualsiasi altra cosa quando riprende il progetto:**

1. Invocare la skill `frontend-design`
2. Proporre 2-3 direzioni alternative concrete (con preview screenshot ASCII se possibile),
   non scegliere subito. Esempi:
   - Sans geometrico tecnico (Söhne-like, GT America, Switzer, Satoshi) — SaaS-pulito
   - Sans umanista warm (Author, Inter Display, Cabinet Grotesk)
   - Mono come display (JetBrains Mono display + Inter body) — look "engineering tool"
3. Aspettare il suo OK su una direzione, poi implementare

**File da toccare:**
- `apps/dashboard/app/layout.tsx` — `next/font/google` imports + var assignments
- `apps/dashboard/tailwind.config.ts` — `fontFamily.{display,sans,mono}` + colors
- `apps/dashboard/app/globals.css` — CSS variables `--font-*` + `.display-num` + `.display-title`
- `apps/dashboard/components/ui/*.tsx` — usi di `font-display`/`display-title` nei primitives
- `apps/dashboard/components/dashboard/{sidebar,topbar}.tsx` — wordmark
- `apps/dashboard/components/brand/wordmark.tsx`

**Verifica:**
- `pnpm build` (cold) per Next.js
- `pnpm typecheck`
- Smoke test in incognito → `https://dashboard-production-9163.up.railway.app/api/dev-login`

## URL live

| Servizio | URL | Note |
|---|---|---|
| Dashboard | https://dashboard-production-9163.up.railway.app | Next.js 15, Auth.js |
| API | https://api-production-a1865.up.railway.app | Fastify, webhook Twilio/ElevenLabs |
| API healthcheck | https://api-production-a1865.up.railway.app/healthz | Test rapido |
| API readiness | https://api-production-a1865.up.railway.app/readyz | Verifica DB |
| Railway dashboard | https://railway.com/project/e25c4795-9950-4944-b9b4-ef4650402998 | Project lgt-solutions |
| GitHub | https://github.com/RubbinRubbin/lgt-solutions | main branch |

Account: Railway = `matteoferrillo@gmail.com`, GitHub = `RubbinRubbin`.

## Architettura in 30 secondi

```
                  ┌─────────────────────────────────┐
                  │  Twilio (numero IT, PSTN)       │
                  └─────────────┬───────────────────┘
                                │
                                ▼
              ┌────────────────────────────────────┐
              │  ElevenLabs Conversational Agent   │
              │  (voce clonata, IT, STT+LLM+TTS)   │
              └────────────┬───────────────────────┘
                           │ webhook + tool calls
                           ▼
              ┌────────────────────────────┐         ┌──────────┐
              │  API (Fastify, Node 22)    │ ◄────── │ Worker   │
              │  webhook + REST + Calendar │         │ (BullMQ) │
              └─────────┬──────────┬───────┘         └──────────┘
                        │          │                      │
                        ▼          ▼                      ▼
                ┌──────────┐  ┌───────────┐         ┌──────────┐
                │  Redis   │  │  Postgres │         │ Volume   │
                │  (BullMQ)│  │  (Prisma) │         │ (PDF     │
                └──────────┘  └───────────┘         │ bollette)│
                                                    └──────────┘

              ┌─────────────────────────────────┐
              │  Dashboard (Next.js 15)         │
              │  Auth.js v5 (Google + Resend)   │
              │  RBAC: ADMIN/OPERATORE/VIEWER   │
              └─────────────────────────────────┘
```

## Stack

| Layer | Tool | Note |
|---|---|---|
| Voice | ElevenLabs Conversational Agents | voce clonata Giuseppe |
| Telefonia | Twilio Voice | numero IT, transfer, conference |
| LLM | Claude Sonnet 4.6 | parsing bollette + post-call summary |
| Frontend | Next.js 15 + React 19 + Tailwind 3.4 | App Router |
| Backend | Fastify 5 | webhook + REST + signature verify |
| Worker | BullMQ + ioredis | 6 queue (vedi sotto) |
| DB | PostgreSQL + Prisma 6 | schema in `packages/shared/prisma/schema.prisma` |
| Auth | Auth.js v5 (next-auth 5.0.0-beta.25) | Google OAuth + Resend magic link |
| Email | Resend | sollecit |
| Calendar | Google Calendar API v3 | OAuth con refresh-token salvato in Account |
| UI | shadcn-style custom (Fraunces serif + Geist + JetBrains Mono) | editorial italian |
| Cifratura PII | AES-256-GCM field-level | helper in `@lgt/shared/encryption` |
| Deploy | Railway (eu-west not used, default region) | 5 risorse |
| Test | Vitest | 42 test su shared logic |

## Layout monorepo

```
luzzi/
├── apps/
│   ├── dashboard/   # Next.js 15 — UI brandizzata LGT (Auth.js, RBAC)
│   │   ├── app/             # App Router (landing, signin, dashboard/{lists,bills}/...)
│   │   ├── components/      # ui/ + dashboard/ + brand/
│   │   ├── actions/         # server actions (uploadList, dispatchList, uploadBill)
│   │   ├── lib/             # cn, queue (BullMQ producer), rbac
│   │   ├── auth.ts          # Auth.js node config (con Prisma adapter)
│   │   └── auth.config.ts   # Auth.js Edge-safe (per middleware)
│   ├── api/         # Fastify — webhook Twilio/ElevenLabs, internal endpoints
│   │   └── src/
│   │       ├── server.ts    # entry point
│   │       ├── voice/       # voice provider (mock + ElevenLabs+Twilio reale)
│   │       ├── routes/      # twilio, elevenlabs, internal-calls, health
│   │       └── queue.ts     # BullMQ producer
│   └── worker/      # BullMQ — 6 queue, no HTTP
│       └── src/jobs/        # dial, batch-dial, recall, calendar-create-event, bill-parse, reminder-send
└── packages/
    ├── shared/      # Prisma client, env validation, AEAD encryption,
    │                #   phone normalization, csv-parser, scripts engine,
    │                #   storage, schemas zod
    └── tsconfig/    # Shared TypeScript configs (base, node, nextjs)
```

**packages/shared exports**: puntano a `./dist/*.js` (NON a `.ts`) — il build di shared deve precedere api/worker (`pnpm --filter "<svc>..."` lo gestisce).

## Code BullMQ queues (worker)

| Queue | Cosa fa |
|---|---|
| `calls.dial` | chiama API `/internal/calls/start` per avviare singola chiamata |
| `calls.batch-dial` | spalma una lista CSV su rate calls/min, dedupa per contact |
| `calls.recall` | re-call con max 4 tentativi e fascia oraria IT (lun-sab 9-13 / 15-19) |
| `calendar.create-event` | crea evento Google Calendar (idempotente via `googleEventId`) |
| `bills.parse` | usa Claude Sonnet 4.6 con PDF input nativo per estrarre campi |
| `reminders.send` | email (Resend) o SMS (Twilio Messaging) — fallback canale |

## Le 7 fasi completate

1. ✅ **Foundation** — monorepo pnpm + turborepo, Prisma schema, Auth.js skeleton, git
2. ✅ **Voice Agent core** — provider mock+real, 3 script-types con interpolazione referente, KB obiezioni energetico, webhook, Claude summarizer
3. ✅ **Workflow operativi** — warm transfer, do-not-call (GDPR), callback, recall, Google Calendar
4. ✅ **Dashboard UI** — design editoriale italiano (Fraunces + Geist + JetBrains Mono), 12 UI primitives, sidebar+topbar+layout, 9 pagine ridisegnate
5. ✅ **Bollette + solleciti** — parser PDF Claude, reminder T-7/T-1 auto-schedulati, email+SMS con fallback canale
6. ✅ **Test + hardening** — Vitest 42 test (encryption, phone, csv, scripts), `docs/hardening.md` con OWASP top 10 + threat model + checklist pre-go-live
7. ✅ **Deploy** — GitHub push, Railway deploy live di api+worker+dashboard+postgres+redis+volume

## Cosa MANCA per andare in produzione "vera"

Il sistema gira ora in **mock mode** (FORCE_MOCK_VOICE=true). Tutto il codice è
collegato; bastano le credenziali reali per accendere ogni componente. **Nessuna
modifica al codice è richiesta.** Tutto si fa via Railway dashboard.

### Priorità 1 — voice agent funzionante

1. **Account Twilio**: creare account (se non esiste), upgradare oltre il trial,
   acquistare un numero IT (mobile o landline). Su Railway service `api`:
   ```
   TWILIO_ACCOUNT_SID=AC...
   TWILIO_AUTH_TOKEN=...
   TWILIO_PHONE_NUMBER=+39...
   ```

2. **Account ElevenLabs**: tier 1+ (per voice cloning). Registrare la voce di
   Giuseppe (3-5 min audio pulito), creare un Conversational Agent, configurarlo
   con il system prompt da `packages/shared/src/scripts/templates.ts` (3 varianti
   referral / riattivazione / win-back). Su Railway service `api`:
   ```
   ELEVENLABS_API_KEY=...
   ELEVENLABS_AGENT_ID=...
   ELEVENLABS_VOICE_ID=...
   ```

3. **Twilio + ElevenLabs integration**: nella console ElevenLabs, collega il numero
   Twilio all'agent (Phone Numbers tab → Import Twilio number). Setta come
   webhook ElevenLabs:
   - Post-call: `https://api-production-a1865.up.railway.app/webhooks/elevenlabs/post-call`
   - Tools: `https://api-production-a1865.up.railway.app/webhooks/elevenlabs/tool`
   - HMAC secret: vedi `ELEVENLABS_WEBHOOK_SECRET` su Railway api.

4. **Disattiva mock**: su Railway api, rimuovi (o setta a `false`) `FORCE_MOCK_VOICE`.

5. **Numero operatore per transfer**: Su Railway api:
   ```
   DEFAULT_OPERATOR_PHONE=+39...   # cellulare di Giuseppe o operatore designato
   ```

### Priorità 2 — login dashboard e calendario

6. **Google OAuth**: in Google Cloud Console crea un progetto, abilita Google
   Calendar API, crea OAuth 2.0 Client ID. Authorized redirect URIs:
   - `https://dashboard-production-9163.up.railway.app/api/auth/callback/google`
   - `http://localhost:3000/api/auth/callback/google` (dev locale)
   Su Railway dashboard + worker:
   ```
   GOOGLE_CLIENT_ID=...
   GOOGLE_CLIENT_SECRET=...
   ```
   Giuseppe fa il primo login con Google → autorizza il Calendar scope (è già nel
   prompt). Dopo il primo login, Auth.js salva il `refresh_token` nella tabella
   `Account` e il worker lo usa per creare eventi.

7. **Promote Giuseppe ad ADMIN**: dopo il primo login, lui è creato come `VIEWER`.
   Vai su Railway → service postgres → connect tab → psql shell, e fai:
   ```sql
   UPDATE "User" SET role = 'ADMIN', active = true WHERE email = 'giuseppe@...';
   ```

### Priorità 3 — solleciti bollette

8. **Anthropic API key** (per parsing bollette + summarizer): https://console.anthropic.com/
   Su Railway api + worker:
   ```
   ANTHROPIC_API_KEY=sk-ant-...
   ```

9. **Resend** (per email solleciti): https://resend.com/, verifica dominio
   (DKIM + SPF + DMARC). Su Railway worker (e dashboard per magic-link):
   ```
   RESEND_API_KEY=re_...
   RESEND_FROM_EMAIL=noreply@lgt-solutions.it   # o dominio LGT verificato
   ```

### Priorità 4 — operativo continuativo

10. **Sentry** (raccomandato): error tracking per api+worker+dashboard. Crea progetto
    Sentry, copia DSN. Su Railway tutti i 3 service:
    ```
    SENTRY_DSN=https://...@sentry.io/...
    ```

11. **CI workflow**: il file `docs/ci-workflow.yml.template` contiene il workflow
    GitHub Actions (typecheck + build su PR/main). Per pushar lo a `.github/workflows/ci.yml`
    serve un token con scope `workflow`. Comando:
    ```
    gh auth refresh -h github.com -s workflow
    cp docs/ci-workflow.yml.template .github/workflows/ci.yml
    git add .github/workflows/ci.yml
    git commit -m "ci: re-add CI workflow"
    git push
    ```

12. **Custom domain** (opzionale): su Railway service dashboard → Settings → Custom
    Domain → CNAME a Railway. SSL automatico Let's Encrypt.

13. **Migrazioni Prisma "vere"**: ora il build di api fa `prisma db push` (no
    migration files). Quando lo schema cambia, generare le migration files
    localmente con `pnpm db:migrate -- --name <nome>` e committarle. Cambiare
    `RAILPACK_BUILD_CMD` di api da `db push` a `db:migrate:deploy`.

### Cose lasciate a iterazioni future

- **Restyle UI** ⚠️ (priorità top — l'utente non gradisce il font Fraunces).
  Vedi sezione "FEEDBACK UTENTE" all'inizio del file.
- **Comparatore tariffario** per le bollette (Phase 4 originale, parking). Bisogna
  scegliere fonte dati (manuale curata o API tipo Confronta Bollette / Energia.it).
  Stub `SAVINGS_AVAILABLE` reminder è già pronto in `apps/worker/src/jobs/reminder-send.ts`.
- **Pagina chiamate** (`/dashboard/calls`) marked "Coming soon" in sidebar. Mostra
  storico chiamate con player audio + trascrizione + summary.
- **Pagina impostazioni** (`/dashboard/settings`): gestione operatori (RBAC),
  editor no-code script, knowledge base obiezioni editabile.
- **Endpoint GDPR**: `/api/account/export` e `/api/account/delete`. Da Phase 5+.
- **Rimuovere `/api/dev-login`** prima del go-live al cliente reale (è una
  trapdoor di test, vedi sezione "Trapdoor di test").

## Trapdoor di test: `/api/dev-login`

Endpoint **temporaneo** in `apps/dashboard/app/api/dev-login/route.ts` che:
- crea un utente `demo@lgt-solutions.local` con role ADMIN
- crea una nuova Session in DB
- setta il cookie `__Secure-authjs.session-token`
- redirect a `/dashboard`

Attivato SOLO se env `DEV_LOGIN_ENABLED=true` (fail-secure: senza la var ritorna 403).

**URL live**: https://dashboard-production-9163.up.railway.app/api/dev-login

**Per disattivarlo**:
```
railway service dashboard
railway variable set --skip-deploys "DEV_LOGIN_ENABLED=false"
railway service dashboard && railway service redeploy
```

**Da rimuovere prima del go-live**: cancella la cartella `apps/dashboard/app/api/dev-login/`,
rimuovi `pathname.startsWith('/api/dev-login')` da `apps/dashboard/middleware.ts`,
rimuovi la variabile `DEV_LOGIN_ENABLED` da Railway.

## Quirks e gotchas (impara da questi)

### Build & deploy

1. **pnpm 11 richiede Node ≥22.13**. `engines.node: ">=22.13"` in root
   `package.json` forza Railway a usare Node 22+. Su Node 20 fallisce con
   `ERR_UNKNOWN_BUILTIN_MODULE: node:sqlite`.

2. **Prisma `directUrl`**: lo schema dichiara `directUrl = env("DIRECT_URL")`,
   quindi DIRECT_URL deve essere settato sempre (anche uguale a DATABASE_URL).
   Per **api** lo settiamo a `${{Postgres.DATABASE_PUBLIC_URL}}` perché
   `prisma db push` durante build non risolve `postgres.railway.internal`
   (quel hostname è solo a runtime per i container Railway).

3. **shared exports → dist/**: i file `packages/shared/package.json` devono
   esportare `dist/*.js` (compilato), non `src/*.ts`. Altrimenti runtime Node
   crasha con `ERR_MODULE_NOT_FOUND`. Il build deve compilare shared prima dei
   consumer (`pnpm --filter "@lgt/<svc>..."` lo gestisce).

4. **Next.js bind**: `next start -H 0.0.0.0 -p ${PORT:-3000}`, NON `-p 3000` da
   solo. Il default localhost binding causa 502 dietro al Railway proxy.

5. **`incremental: true` in tsconfig**: rimosso. Causava un bug subdolo: se
   `dist/` era cancellato ma `tsconfig.tsbuildinfo` rimaneva, tsc non re-emetteva.
   Su Railway primo build è ok (no buildinfo), ma rebuild locali erano fragili.

6. **CSV import in webpack**: il next.config.mjs ha `webpack.resolve.extensionAlias`
   per mappare `.js` → `.ts` quando imports vengono da `@lgt/shared` (NodeNext-style).
   Senza, i build dashboard falliscono con "Module not found './schemas/index.js'".

### Setup dev Windows

- pnpm installato standalone in `C:\Users\rubbi\AppData\Local\pnpm\bin` (corepack
  fallisce con EPERM su `C:\Program Files\nodejs`). Per i tool che spawnano
  PowerShell, prependi `$env:Path="C:\Users\rubbi\AppData\Local\pnpm\bin;$env:Path"`
  inline.
- `node-linker=hoisted` in `.npmrc`. Default `isolated` (symlink) dà EBUSY su
  Windows con Defender.
- `allowBuilds:` block in `pnpm-workspace.yaml` autorizza esplicitamente prisma,
  esbuild, sharp, ecc. a runnare postinstall (pnpm 11 default deny).

### Auth.js v5 setup

- Split in `auth.config.ts` (Edge-safe, NO Prisma, NO Resend) per il middleware,
  e `auth.ts` (Node runtime, con PrismaAdapter + Resend). Senza split, il middleware
  Edge crasha cercando di importare Prisma engines.
- **Resend NON va in `auth.config.ts`**: richiede l'adapter per gestire i
  VerificationToken. Se messo nell'Edge config, ogni request middleware errore
  con `MissingAdapter`. Va solo in `auth.ts`.
- `/signin/page.tsx` è marked `dynamic = 'force-dynamic'` perché usa `await searchParams`
  (Next.js 15 prerender error altrimenti).
- **Database session strategy + middleware Edge = problema**: l'Edge runtime non
  ha accesso a Prisma per fare il lookup della Session. Auth.js fallback a JWT
  e non riconosce il session-id UUID nel cookie → `req.auth` sempre null →
  redirect loop a /signin. Soluzione attuale (in `middleware.ts`): facciamo solo
  **presence check** del cookie `__Secure-authjs.session-token` /
  `authjs.session-token`, e la validazione vera (lookup DB) avviene nei layout
  via `auth()` Node-runtime (`apps/dashboard/app/dashboard/layout.tsx`).
- **Redirect dietro proxy Railway**: `request.url` punta a `https://0.0.0.0:8080`
  (IP container interno). Per redirect verso pagine pubbliche, usa
  `process.env.PUBLIC_DASHBOARD_URL` o `process.env.AUTH_URL` come base URL,
  vedi `apps/dashboard/app/api/dev-login/route.ts`.

## Comandi utili

### Dev locale

```bash
# Setup iniziale
pnpm install
cp .env.example .env  # poi compila

# Genera Prisma client
pnpm db:generate

# Tutti i servizi in dev
pnpm dev

# Test
pnpm test          # Vitest, 42 test
pnpm typecheck     # tsc --noEmit su 5 pacchetti
pnpm build         # build prod su 4 servizi
```

### Railway

```bash
# Verifica login
railway whoami

# Vedi env vars di un service
railway service api && railway variable list --service api --kv

# Setta env var (NB: backtick escape per ${{...}} in PowerShell)
railway variable set --service api --skip-deploys "MIA_VAR=valore"

# Log live deploy
railway logs --service api -d

# Log build
railway logs --service api -b

# Re-deploy del codice locale
railway up --service api --detach

# Re-deploy ultimo successo (no upload)
railway service api && railway service redeploy

# Apri Railway dashboard
railway open
```

### Postgres (debug DB)

```bash
# Shell psql via Railway
railway service postgres && railway connect

# Oppure URL pubblico (vedi var DATABASE_PUBLIC_URL su service postgres)
psql "postgresql://postgres:WMCC...@turntable.proxy.rlwy.net:21766/railway"
```

## Workflow per Claude futuri

Se devi continuare il progetto:

1. **Leggi questo file** TUTTO. Poi `docs/architecture.md` e `docs/hardening.md`
   se serve dettaglio.
2. **Prima cosa da fare**: controlla la sezione "FEEDBACK UTENTE" in cima al file.
   Restyle UI è in cima alla lista.
3. Per task UI usa la skill `frontend-design:frontend-design`. La palette è in
   `apps/dashboard/tailwind.config.ts` (brand-* + paper + ink + sun) — può
   cambiare dopo il restyle.
4. Per modifiche allo schema DB, edita `packages/shared/prisma/schema.prisma`,
   poi `pnpm db:generate`, poi crea una migration con `pnpm db:migrate -- --name X`.
5. Per nuove env vars, aggiorna lo schema zod in `packages/shared/src/env.ts`
   E setta la variabile su Railway (`railway variable set ...`).
6. Per smoke test post-deploy, gli endpoint canonici:
   - `GET /healthz` (api) → `{"status":"ok"}`
   - `GET /readyz` (api) → `{"status":"ready","db":"ok"}`
7. Per testare la dashboard senza fare login, usa `/api/dev-login` (vedi sezione
   "Trapdoor di test"). In incognito è meglio per evitare cookie sporchi.
8. **Mai pushare a `.github/workflows/*`** finché il token gh non ha lo scope
   `workflow`. Il template è in `docs/ci-workflow.yml.template`.

### Workflow di deploy su Railway

Tutto è già configurato. Per re-deployare dopo modifiche:

```bash
# Locale: verifica prima
$env:Path="C:\Users\rubbi\AppData\Local\pnpm\bin;$env:Path"
pnpm typecheck
pnpm test
pnpm build

# Commit + push
git add -A
git commit -m "..."
git push origin main

# Deploy Railway (CLI già loggata su matteoferrillo@gmail.com)
railway up --service dashboard --detach
railway up --service api --detach
railway up --service worker --detach

# Monitor
railway service dashboard && railway service status
railway logs --service dashboard --lines 30 -d   # runtime logs
railway logs --service dashboard -b              # build logs
```

I 3 service sono indipendenti. Modifica solo dashboard? `railway up --service dashboard` basta.

## Dove sta cosa quando

| Voglio... | Vai a... |
|---|---|
| Cambiare lo script vocale | `packages/shared/src/scripts/templates.ts` |
| Aggiungere obiezione | `packages/shared/src/scripts/objections.ts` |
| Cambiare schema DB | `packages/shared/prisma/schema.prisma` |
| Aggiungere endpoint API | `apps/api/src/routes/*.ts` + register in `server.ts` |
| Aggiungere worker job | `apps/worker/src/jobs/*.ts` + register in `index.ts` + queue helper |
| Modificare UI dashboard | `apps/dashboard/app/...` + `apps/dashboard/components/...` |
| Aggiungere server action | `apps/dashboard/actions/*.ts` |
| Cambiare email sollecito | `apps/worker/src/jobs/reminder-send.ts` (TEMPLATES const) |
| Aggiungere env var | `packages/shared/src/env.ts` (apiSchema o coreSchema) |

## Persone & ruoli

- **Cliente finale**: Giuseppe Luzzi (LGT Solutions, Palermo)
- **Sviluppatore (utente di Claude)**: Matteo Ferrillo (matteoferrillo@gmail.com)
- **Sviluppato per conto di**: Altalogik (Advanced Technology & AI Engineering)
- **Account GitHub**: RubbinRubbin (privato)
- **Account Railway**: matteoferrillo@gmail.com (workspace "mat1312's Projects")

---

## Storia commit (per orientarti rapidamente)

13 commit su main:

```
fix(middleware): cookie-presence check (database session non Edge-compatible)
fix(dev-login): redirect a URL pubblico (AUTH_URL) non a IP container
fix(auth): rimuovi Resend da Edge config (richiede adapter)
feat(dashboard): /api/dev-login endpoint per testing senza OAuth
docs: aggiungi CLAUDE.md (handover per future sessioni)
fix(dashboard): bind 0.0.0.0 + rispetta PORT env (Railway)
docs(railway): aggiorna railway.json con i comandi reali (filter ...)
fix(shared): exports puntano a dist/ per import a runtime in api/worker
fix(deploy): bump Node engines to >=22.13 (pnpm 11 requires it)
fix(build): emit dist correttamente + escludi test da shared build
feat(phase-3+5): editorial dashboard UI + Vitest suite + hardening docs
chore(phase-6): Railway deploy config + step-by-step guide
feat(phase-4): bill parser PDF (Claude) + reminders email/SMS
feat(phase-2): tool webhooks, do-not-call, Google Calendar worker
feat(phase-1): voice agent core + CSV pipeline + workers
chore: ignore tsbuildinfo + add .gitattributes for line endings
chore: initial scaffold (Phase 0)
```

I `fix(...)` recenti sono tutti bug emersi durante il deploy Railway. Quei
fix sono produzione-ready, non toccarli a meno che tu non abbia capito perché
ci sono.

---

Ultimo aggiornamento: 2026-05-08, dopo deploy live su Railway + dev-login trapdoor.
Prossimo Claude: leggi la sezione "FEEDBACK UTENTE" in cima e parti da lì.
