# Sicurezza — LGT Solutions

## Principi

1. **Zero secrets in code**. Tutti i segreti in Railway env vars; mai in git (vedi `.gitignore`).
2. **Encryption everywhere**. TLS in transit, encryption at rest a livello DB, AEAD field-level su PII.
3. **Defense in depth**. Helmet, CORS strict, rate limiting, signature verification webhook, RBAC.
4. **Auditable**. Ogni azione amministrativa scrive una riga in `AuditLog`.
5. **Privacy by design**. PII redatta nei log applicativi, retention policy esplicita.

## Crittografia field-level

Campi sensibili (telefoni, email, codici fiscali) sono cifrati con AES-256-GCM
prima della scrittura in DB. La chiave (`ENCRYPTION_KEY`, 32 bytes esadecimali)
è iniettata via env. Affianco al campo `*Enc` esiste un `*Hash` (SHA-256 deterministico)
per lookup e dedup.

Vedi `packages/shared/src/encryption.ts`.

## Webhook security

- **Twilio**: ogni webhook valida `X-Twilio-Signature` con `twilio.validateRequest`.
- **ElevenLabs**: webhook post-call valida HMAC su `X-Eleven-Signature` (Phase 1).
- Rate limit 200 req/min globale + per-IP.

## RBAC

Tre ruoli: `ADMIN`, `OPERATORE`, `VIEWER`. Implementati in `apps/dashboard/lib/rbac.ts`
(server-side `requireRole(role)`).

## GDPR / Garante Italia

- Liberatoria + privacy policy nelle prime righe degli script (Phase 1).
- Endpoint `/api/account/export` e `/api/account/delete` (Phase 5).
- Retention: trascrizioni 12 mesi, audio 6 mesi, audit log 24 mesi (configurabile).
- Tutti i dati restano in EU (Railway region eu-west).

## Backup & disaster recovery

- Postgres: backup automatici giornalieri Railway, retention 30 gg.
- Test di restore mensile (Phase 5 documenta runbook).
