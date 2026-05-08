# Deploy su Railway — LGT Solutions

Guida step-by-step per il primo deploy. Tempo: ~10 minuti.

## Architettura su Railway

Un solo project Railway con **5 risorse**:

| Risorsa | Tipo | Sorgente |
|---|---|---|
| `postgres` | Database | Add-on Railway managed |
| `redis` | Database | Add-on Railway managed |
| `api` | Service | GitHub repo `lgt-solutions`, root `/` |
| `worker` | Service | GitHub repo `lgt-solutions`, root `/` |
| `dashboard` | Service | GitHub repo `lgt-solutions`, root `/` |

Region consigliata: **EU West** (per GDPR — dati cliente in UE).

## Step 1 — Crea il progetto

1. Vai su https://railway.com (account già fatto? bene; altrimenti signup con GitHub).
2. **+ New Project** → **Empty Project**.
3. Rinominalo `lgt-solutions`.
4. Settings → **Region**: scegli `eu-west`.

## Step 2 — Aggiungi Postgres + Redis

1. Nel project, click **+ Create** → **Database** → **PostgreSQL**.
2. Click **+ Create** → **Database** → **Redis**.

Railway esporrà automaticamente le variabili `DATABASE_URL`, `DATABASE_PUBLIC_URL`, `REDIS_URL`, `REDIS_PUBLIC_URL`.

## Step 3 — Connetti il repo GitHub

1. **+ Create** → **GitHub Repo**.
2. Autorizza Railway ad accedere al tuo GitHub (se non l'hai già fatto).
3. Seleziona `RubbinRubbin/lgt-solutions`.
4. Railway crea un service: rinominalo `api`.

Ripeti per creare i service `worker` e `dashboard` dallo **stesso** repo.

## Step 4 — Configura ciascun service

Per ognuno dei 3 service (`api`, `worker`, `dashboard`), nella tab **Settings**:

### Service `api`

| Campo | Valore |
|---|---|
| Root Directory | (lascia vuoto: monorepo root) |
| Build Command | `pnpm install --frozen-lockfile && pnpm db:generate && pnpm --filter @lgt/api build` |
| Start Command | `pnpm --filter @lgt/api start` |
| Healthcheck Path | `/healthz` |
| Healthcheck Timeout | `300` |

Network → **Generate Domain** (per webhook Twilio/ElevenLabs).
Annota il dominio (es. `lgt-api-production.up.railway.app`).

### Service `worker`

| Campo | Valore |
|---|---|
| Root Directory | (vuoto) |
| Build Command | `pnpm install --frozen-lockfile && pnpm db:generate && pnpm --filter @lgt/worker build` |
| Start Command | `pnpm --filter @lgt/worker start` |
| Healthcheck Path | (nessuno — è un worker) |

Volume Mount: in **Settings → Volumes**, crea un volume mount su `/data` per
i PDF bollette persistenti.

### Service `dashboard`

| Campo | Valore |
|---|---|
| Root Directory | (vuoto) |
| Build Command | `pnpm install --frozen-lockfile && pnpm db:generate && pnpm --filter @lgt/dashboard build` |
| Start Command | `pnpm --filter @lgt/dashboard start` |

Network → **Generate Domain** (es. `lgt-dashboard-production.up.railway.app`).
Annota il dominio.

## Step 5 — Variabili d'ambiente

Nel project **Settings → Shared Variables**, aggiungi (queste vengono iniettate
in tutti e 3 i service):

```
NODE_ENV=production
DATABASE_URL=${{Postgres.DATABASE_URL}}
REDIS_URL=${{Redis.REDIS_URL}}

# Genera con: openssl rand -base64 32
AUTH_SECRET=<32-byte-random>

# Genera con: openssl rand -hex 32
ENCRYPTION_KEY=<64-hex-chars>

# Genera con: openssl rand -hex 32
INTERNAL_API_TOKEN=<64-hex-chars>

# URL pubblici (sostituisci con i domini reali generati allo Step 4)
PUBLIC_API_URL=https://lgt-api-production.up.railway.app
PUBLIC_DASHBOARD_URL=https://lgt-dashboard-production.up.railway.app
AUTH_URL=https://lgt-dashboard-production.up.railway.app

# Account dei provider (creali su ciascuno e incolla qui)
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_PHONE_NUMBER=+39...

ELEVENLABS_API_KEY=
ELEVENLABS_AGENT_ID=
ELEVENLABS_VOICE_ID=
ELEVENLABS_WEBHOOK_SECRET=

ANTHROPIC_API_KEY=

GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=

RESEND_API_KEY=
RESEND_FROM_EMAIL=noreply@lgt.example.com

DEFAULT_OPERATOR_PHONE=+39...

SENTRY_DSN=

# Storage bollette (Railway volume mount sul worker)
BILL_STORAGE_DIR=/data/bills
```

> **Suggerimento**: per le 3 chiavi random (`AUTH_SECRET`, `ENCRYPTION_KEY`,
> `INTERNAL_API_TOKEN`), fammi sapere quando vuoi e te le genero al volo nel
> formato giusto.

## Step 6 — Deploy iniziale + migrazioni

1. Triggerа il deploy: i 3 service partono in sequenza.
2. La prima volta servono le migrazioni Prisma. Apri la **shell del service `api`**
   in Railway e lancia:
   ```
   pnpm --filter @lgt/shared exec prisma migrate deploy
   ```
   (oppure aggiungi questo step al Build Command di `api` per renderlo automatico).

## Step 7 — Configurazione webhook Twilio + ElevenLabs

Una volta che `api` è online (su `https://lgt-api-production.up.railway.app`):

1. **Twilio**: nella console Twilio, sul numero acquistato, configura:
   - Voice `A CALL COMES IN`: webhook `https://<api>/webhooks/twilio/voice`
   - Status callback: `https://<api>/webhooks/twilio/status`
2. **ElevenLabs**: nel dashboard ElevenLabs, sull'agent:
   - Post-call webhook: `https://<api>/webhooks/elevenlabs/post-call`
   - Tools webhook: `https://<api>/webhooks/elevenlabs/tool`
   - Imposta lo stesso `ELEVENLABS_WEBHOOK_SECRET` configurato nelle env Railway.

## Step 8 — Smoke test

```
curl https://<api>/healthz
# {"status":"ok","ts":"..."}

curl https://<api>/readyz
# {"status":"ready","db":"ok","ts":"..."}
```

Login dashboard: vai su `https://<dashboard>/signin` → Login con Google.

## CI workflow

Il file `.github/workflows/ci.yml` è temporaneamente fuori dal repo perché
il push iniziale è stato fatto con un OAuth token senza scope `workflow`.
Per rimetterlo:

```
gh auth refresh -h github.com -s workflow
# poi rimetto il file e committo
```

Il backup è in `/tmp/ci.yml.bak`. Senza CI il deploy funziona comunque
(Railway compila al deploy).

## Custom domain

Network → **Custom Domain** → CNAME a Railway. SSL via Let's Encrypt automatico.
