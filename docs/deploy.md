# Deploy — LGT Solutions

## Railway (produzione)

L'infrastruttura usa 5 risorse Railway nello stesso project:

| Service | Tipo | Repo path |
|---|---|---|
| `dashboard` | Next.js 15 | `apps/dashboard` |
| `api` | Fastify | `apps/api` |
| `worker` | BullMQ worker | `apps/worker` |
| `postgres` | Postgres managed | — |
| `redis` | Redis managed | — |

Region: **eu-west** (dati in UE per GDPR).

### Build commands

Configurati in Railway service settings:

| Service | Build Command | Start Command |
|---|---|---|
| dashboard | `pnpm install --frozen-lockfile && pnpm db:generate && pnpm --filter @lgt/dashboard build` | `pnpm --filter @lgt/dashboard start` |
| api | `pnpm install --frozen-lockfile && pnpm db:generate && pnpm --filter @lgt/api build` | `pnpm --filter @lgt/api start` |
| worker | `pnpm install --frozen-lockfile && pnpm db:generate && pnpm --filter @lgt/worker build` | `pnpm --filter @lgt/worker start` |

### Migrazioni Prisma

Eseguite manualmente dopo ogni deploy (o via CI step):
```
pnpm db:migrate deploy
```

### Variabili d'ambiente

Vedi `.env.example`. Su Railway, popola tutti i valori in `Project → Variables`,
e collega le shared variables a tutti e 3 i servizi.

## CI/CD (GitHub Actions)

`.github/workflows/ci.yml` — typecheck + build su ogni PR.
Auto-deploy Railway su push a `main` (configurato lato Railway).

## Custom domain

DNS provider → CNAME a Railway. SSL automatico (Let's Encrypt via Railway).

## Smoke test post-deploy

1. `GET /healthz` su `api` → 200
2. `GET /readyz` su `api` → 200 (DB raggiungibile)
3. Login dashboard → callback Google funzionante
4. Upload CSV di test → contatti creati
5. Test call su numero pilota → trascrizione + summary salvati
