# CLAUDE.md — handover per Claude futuri

> Questo file viene caricato automaticamente nel contesto di Claude Code in
> questa cartella. Leggi prima questo, poi `Preventivo_154_GiuseppeLuzzi_NoPrezzo.pdf`
> se ti serve il brief funzionale originale.

## TL;DR

Sistema AI vocale outbound + dashboard + automazione bollette per **LGT Solution**
(consulenza energetica e tutela clienti · sede legale Selvazzano Dentro (PD) ·
cliente: **Giuseppe Luzzi**). Sviluppato per conto di **Altalogik** (offerta N. 154).

> **Telefonia (aggiornato 2026-07-16): niente più Twilio.** L'architettura ora è
> **DIDWW (numero +39 049 7988827, SIP trunk) + ElevenLabs Conversational Agents**.
> Outbound via `POST /v1/convai/sip-trunk/outbound-call`, warm transfer nativo
> ElevenLabs (`transfer_to_number`), post-call firmato con HMAC nativa ElevenLabs,
> tool webhook protetti con header `X-Tool-Secret`. Solleciti bollette = email-only
> (Resend), SMS rimossi.

**Stato (al 2026-06-23):**
- 7 fasi su 7 completate, codice 100% scritto e testato
- Repository GitHub: https://github.com/RubbinRubbin/lgt-solution (privato)
- Deploy live su Railway con **provider voce reale** (FORCE_MOCK_VOICE=false dal 2026-07-21)
- Dashboard, API, Worker tutti SUCCESS, healthcheck verde, DB raggiungibile
- 13k+ LOC, **43 unit test verdi**, typecheck verde su 5 pacchetti
- **Font ridisegnato**: Inter (UI) + Space Grotesk (display/numeri) + JetBrains Mono — niente più Fraunces serif
- **Pagina /dashboard/calls** costruita (lista + dettaglio con audio player, trascrizione, summary)
- **Voce "Impostazioni" rimossa dalla sidebar** (non richiesta dal preventivo)
- **Login**: provider Credentials (email + password hardcoded), session strategy JWT.
  Niente più Google OAuth, niente magic-link Resend, niente trapdoor `/api/dev-login`.
  Credenziali: `admin@lgt.it` / `lgt2026` (in `apps/dashboard/auth.ts`, costanti in cima al file).
- **AI Act Art. 50** (giu 2026): apertura di disclosure AI ("sono un assistente vocale AI di
  LGT Solution… la chiamata è registrata") cablata in tutti e 3 i template
  (`packages/shared/src/scripts/templates.ts`) + test di guard in `templates.test.ts`.
- **RPO (Registro Pubblico Opposizioni)** (giu 2026): nuova tabella Prisma `RpoCheck` + client
  X.509 mTLS in `apps/worker/src/lib/rpo-client.ts` + cache 15gg in `rpo-cache.ts` +
  gate fail-closed in `batch-dial.ts`. Mock client attivo finché `RPO_ENABLED` è false.

## Mappa preventivo → codice

Il preventivo (Offerta N. 154) chiede **12 cose**. Audit del 2026-07-21 (non fidarti
del vecchio "tutte implementate": era falso).

**OK**: script multi-tipo, referente da CSV, KB obiezioni, trascrizione+summary,
dashboard, voce clonata (configurata sull'agent ElevenLabs — nota: `ELEVENLABS_VOICE_ID`
esiste in env ma **non è letta da nessuna riga di codice**, la voce vive solo in console).

**Sistemate il 2026-07-21** (commit `fix(voice): payload post-call…`, 19/19 test E2E
verdi contro produzione):
- Il webhook post-call arriva **incapsulato in `{type, event_timestamp, data}`** e
  `conversation_initiation_client_data` è **fratello di `metadata`, non figlio**. Il
  codice leggeva `payload.metadata.conversation_initiation_client_data`: sempre
  `undefined` → **400 su ogni post-call**. Zero trascrizioni, zero riepiloghi, zero
  appuntamenti. Si sarebbe visto solo alla prima chiamata vera.
- Il ciclo di vita non si chiudeva mai: nessuna riga scriveva `status`/`endedAt`/
  `durationSec`, quindi lo stato restava `DIALING` per sempre → la re-call non
  partiva mai, `batch-dial` saltava i contatti come "già in corso" (**rilanciare
  una lista non richiamava nessuno**) e la dashboard mostrava sempre `—`.
- `book_appointment` era un no-op: l'appuntamento lo creava solo il riepilogo di
  Claude, quindi senza `ANTHROPIC_API_KEY` non nasceva mai. Ora lo crea il tool dai
  parametri confermati a voce (upsert su `callId`, niente duplicati).

**Ancora aperte** (vedi "Cosa MANCA"): trasferimento a operatore che *squilla davvero*
(serve il system tool `transfer_to_number`), Google Calendar (mancano le credenziali),
`costCents` mai popolato (ElevenLabs dà **crediti**, non centesimi: serve decidere il
cambio o rinominare il campo), RBAC non applicato alle pagine di lettura.

Cose **non nel preventivo** che restano fuori scope (è OK così):
- Comparatore tariffario bollette (stub `SAVINGS_AVAILABLE` pronto, ma manca fonte dati)
- Endpoint GDPR `/api/account/export` e `/delete`
- Pagina impostazioni (gestione operatori / editor script no-code)

## URL live

| Servizio | URL | Note |
|---|---|---|
| Dashboard | https://dashboard-production-9163.up.railway.app | Next.js 15, Auth.js |
| API | https://api-production-a1865.up.railway.app | Fastify, webhook Twilio/ElevenLabs |
| API healthcheck | https://api-production-a1865.up.railway.app/healthz | Test rapido |
| API readiness | https://api-production-a1865.up.railway.app/readyz | Verifica DB |
| Railway dashboard | https://railway.com/project/e25c4795-9950-4944-b9b4-ef4650402998 | Project lgt-solution |
| GitHub | https://github.com/RubbinRubbin/lgt-solution | main branch |

Account: Railway = `matteoferrillo@gmail.com`, GitHub = `RubbinRubbin`.

## Architettura in 30 secondi

```
                  ┌─────────────────────────────────┐
                  │  DIDWW (+39 049 7988827, SIP)   │
                  │  Voice IN/OUT trunk, PSTN IT    │
                  └─────────────┬───────────────────┘
                                │ SIP
                                ▼
              ┌────────────────────────────────────┐
              │  ElevenLabs Conversational Agent   │
              │  (voce clonata, IT, STT+LLM+TTS)   │
              │  outbound via SIP trunk            │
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
| Voice | ElevenLabs Conversational Agents | voce clonata Giuseppe, outbound SIP |
| Telefonia | DIDWW (SIP trunk) | numero +39 049 7988827, Voice IN/OUT trunk |
| LLM | Claude Sonnet 4.6 | parsing bollette + post-call summary |
| Frontend | Next.js 15 + React 19 + Tailwind 3.4 | App Router |
| Backend | Fastify 5 | webhook + REST + signature verify |
| Worker | BullMQ + ioredis | 6 queue (vedi sotto) |
| DB | PostgreSQL + Prisma 6 | schema in `packages/shared/prisma/schema.prisma` |
| Auth | Auth.js v5 (next-auth 5.0.0-beta.25) | Credentials provider (email+password hardcoded), session JWT |
| Email | Resend | sollecit |
| Calendar | Google Calendar API v3 | OAuth con refresh-token salvato in Account |
| UI | shadcn-style custom (Inter + Space Grotesk display + JetBrains Mono) | sans geometrico tecnico |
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
| `reminders.send` | email (Resend) — canale unico (SMS Twilio rimossi) |

## Le 7 fasi completate

1. ✅ **Foundation** — monorepo pnpm + turborepo, Prisma schema, Auth.js skeleton, git
2. ✅ **Voice Agent core** — provider mock+real, 3 script-types con interpolazione referente, KB obiezioni energetico, webhook, Claude summarizer
3. ✅ **Workflow operativi** — warm transfer, do-not-call (GDPR), callback, recall, Google Calendar
4. ✅ **Dashboard UI** — design editoriale italiano (Fraunces + Geist + JetBrains Mono), 12 UI primitives, sidebar+topbar+layout, 9 pagine ridisegnate
5. ✅ **Bollette + solleciti** — parser PDF Claude, reminder T-7/T-1 auto-schedulati, email+SMS con fallback canale
6. ✅ **Test + hardening** — Vitest 42 test (encryption, phone, csv, scripts), `docs/hardening.md` con OWASP top 10 + threat model + checklist pre-go-live
7. ✅ **Deploy** — GitHub push, Railway deploy live di api+worker+dashboard+postgres+redis+volume

## Cosa MANCA per andare in produzione "vera"

La catena telefonica è **completa e verificata su chiamata reale** (2026-07-21):
trunk DIDWW → ElevenLabs → squillo sul cellulare → post-call webhook → Call chiusa
a DB. L'inbound resta volutamente muto (fuori preventivo).

🔴 **Unico blocco residuo: l'abbonamento ElevenLabs è `past_due`.** Ogni
conversazione muore dopo ~1 secondo con `termination_reason: "This request cannot
be processed due to a payment issue."` (`GET /v1/user/subscription` →
`status: "past_due"`, `has_open_invoices: true`, fattura aperta 26,84 USD sul tier
creator, account `giuseppeluzzi2025@gmail.com`). **Non è un problema di codice né di
telefonia**: la chiamata esce, squilla e viene risposta: è ElevenLabs che rifiuta di
far girare l'LLM. Va pagata la fattura, poi il primo test passa senza altre modifiche.

**Credenziali di terzi ancora da procurare** — senza queste tre cose alcuni
deliverable restano a metà, e nessuna è un problema di codice:
- `ANTHROPIC_API_KEY` (service **api**): senza, niente riepilogo strutturato né
  `outcome`. C'è un fallback che salva il riepilogo testuale di ElevenLabs, ma
  l'esito classificato serve alla dashboard e alle metriche.
- `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` (service **dashboard** + **worker**):
  senza, l'`Appointment` viene creato in DB ma il job calendario fa **skip
  silenzioso** e l'evento su Google Calendar non nasce mai. Deliverable a
  preventivo: da chiudere prima della consegna.
- `RESEND_API_KEY` + `RESEND_FROM_EMAIL` (service **worker**): senza, i solleciti
  bollette non partono.

⚠️ **RPO prima del go-live**: `RPO_ENABLED` è false, quindi gira il mock che tratta
ogni numero come chiamabile. Il gate fail-closed in `batch-dial.ts` esiste ma è
inefficace così. Accendere l'outbound reale senza RPO è una violazione del DPR
178/2010, non un dettaglio tecnico.

### Priorità 1 — voice agent funzionante (DIDWW SIP + ElevenLabs)

Stato al 2026-07-16: verifica indirizzo DIDWW **approvata** (ref MHE-900300), numero
**+39 049 7988827** attivo e sbloccato (049 Padova, coerente con la sede legale di
Selvazzano Dentro PD).

**L'INBOUND è VOLUTAMENTE MUTO — non è a preventivo.** L'Offerta N. 154 è
esplicitamente *"Sistema AI Vocale **Outbound**"* e il Modulo 1 è *"Agente AI Vocale
**Outbound** con Voce Clonata"*: la parola "inbound" non compare mai. Decisione
(Matteo, 2026-07-16): il DID **non ha voice_in_trunk assegnato**, chi chiama trova
occupato. Non "attivare l'inbound" pensando di fare cosa gradita: è fuori scope.

Se un giorno servisse riaccenderlo, il trunk è già pronto e basta riassegnare il DID:
- DIDWW Voice IN trunk `25de75e9-d2bd-4492-90e5-a86e9e98936f` → R-URI
  `sip:+390497988827@sip.rtc.elevenlabs.io:5060`, TCP, codec PCMU+PCMA, digest auth ON.
- Numero già importato in ElevenLabs come SIP trunk
  (`phnum_9101kxnnbhv0fgkvjdaktcxs62ts`) e assegnato all'agent.
- ⚠️ Il formato del numero deve **coincidere** fra R-URI DIDWW e numero importato in
  ElevenLabs (qui: entrambi col `+`), altrimenti la chiamata non viene instradata.
- ⚠️ `codec_ids` DIDWW: usare **[9,10] = PCMU+PCMA**. Il 7 è G723, che ElevenLabs
  non supporta.
- ⚠️ **In entrata i tool NON salvano nulla**: il backend identifica la chiamata con
  `internalCallId`, che esiste solo perché lo genera lui in uscita. Su una chiamata
  entrante `book_appointment` non crea l'appuntamento, `mark_do_not_call` perde la
  richiesta e `/post-call` torna 400 (nessuna trascrizione). Prima di riaccendere
  l'inbound serve cablare Contact/Call dal `system__caller_id` (c'è già `phoneHash`
  deterministico su Contact per il lookup).
- Il prompt base dell'agent è oggi un prompt di accoglienza inbound, **inerte**:
  l'outbound sovrascrive sempre prompt e first_message via override.

**L'OUTBOUND è CABLATO E VERIFICATO** dal 2026-07-21 (unico blocco residuo: la
fattura ElevenLabs non pagata, vedi "Cosa MANCA"):

1. ✅ **Accesso Voice OUT DIDWW: sono DUE abilitazioni distinte, non una.**
   - **(a) Servizio outbound** — pannello, Voice > Outbound Trunks > **Get Access**.
     Ottenuta il 2026-07-21. Da qui si creano i trunk **dal pannello**.
   - **(b) Gestione dei trunk via API** — **NON è inclusa in (a)** e non si richiede
     dal pannello: si chiede scrivendo a **sales@didww.com**. Testuale dalla doc
     (`doc.didww.com/api3/2026-04-16/inventory-resources/voice-out-trunks/`):
     *"Voice out trunk management via API is not enabled by default."*
     Finché manca, `GET`/`POST /v3/voice_out_trunks` rispondono **403 "Access for
     Customer is Denied"** anche con il servizio attivo e il pannello funzionante.
     **Sbloccata il 2026-07-21** → i trunk dei clienti futuri si creano via API.
   Entrambe sono **una tantum PER ACCOUNT, non per cliente**.

2. ✅ **Voice OUT trunk creato via API il 2026-07-21**:
   `095c7d3a-5130-4c8a-b350-29089d44edee` — *"LGT Luzzi -> ElevenLabs"*,
   `external_reference_id: "lgt-solution"`.
   - auth `credentials_and_ip`, `allowed_sip_ips: ["0.0.0.0/0"]` (ElevenLabs non
     pubblica IP statici fuori dai piani enterprise: la sicurezza sta nel digest)
   - `allow_any_did_as_cli: false` + relationship `dids` = solo il DID di LGT, così
     il trunk non può presentare CLI di altri clienti dell'account e i CDR sono
     attribuibili per cliente
   - `on_cli_mismatch_action: "reject_call"` (la doc cita `replace_cli`: **l'API lo
     rifiuta**, i valori buoni sono `send_original_cli` e `reject_call`)
   - `default_dst_action: "reject_all"` + `dst_prefixes: ["39"]` → se le credenziali
     trapelano si può chiamare solo l'Italia, non il resto del mondo
   - `capacity_limit: 10` — **deve restare ≥ della concurrency del worker
     `calls.dial`** (`apps/worker/src/index.ts`, oggi 10): se il trunk è più stretto,
     le chiamate in eccesso tornano 503 e finiscono FAILED senza motivo apparente
   - vincoli scoperti a mano: `threshold_amount` ≥ 50, `allowed_rtp_ips` non accetta
     `0.0.0.0/0` (va `null`)

   Numero ElevenLabs collegato: `PATCH /v1/convai/phone-numbers/phnum_9101kxnnbhv0fgkvjdaktcxs62ts`
   con `outbound_trunk_config: { address: "fra.eu.out.didww.com", transport: "tcp",
   media_encryption: "disabled", credentials: {...}, enabled_codecs: ["PCMU/8000","PCMA/8000"] }`
   → `supports_outbound: true`. Il POP di terminazione per l'Italia è **FRA**
   (`fra.eu.out.didww.com` → 46.19.210.19).

   **Diagnostica SIP**: il numero ha `store_sip_messages: true`, quindi
   `GET /v1/convai/conversations/{id}/sip-messages` restituisce l'intero dialogo SIP
   (INVITE → 401 → digest → 180 Ringing → 200 OK → BYE). È il modo più veloce per
   capire se un fallimento è di rete/telefonia o di ElevenLabs.

3. **Env su Railway service `api`** — ✅ già tutte impostate e verificate:
   ```
   ELEVENLABS_API_KEY / ELEVENLABS_AGENT_ID / ELEVENLABS_VOICE_ID
   ELEVENLABS_AGENT_PHONE_NUMBER_ID=phnum_9101kxnnbhv0fgkvjdaktcxs62ts
   ELEVENLABS_WEBHOOK_SECRET=wsec_...     # secret HMAC post-call, prefisso incluso
   ELEVENLABS_TOOL_SECRET=...             # shared secret tool (header X-Tool-Secret)
   ```

4. **Webhook ElevenLabs** — ✅ configurati e testati in produzione (9/9):
   - Post-call `…/webhooks/elevenlabs/post-call`: webhook creato via API
     (`POST /v1/workspace/webhooks` con `settings.auth_type: "hmac"` → restituisce
     `webhook_secret`; poi `PATCH /v1/convai/settings` con `post_call_webhook_id`).
     La firma usa il secret **intero, prefisso `wsec_` incluso**, come chiave HMAC
     su `"{timestamp}.{rawBody}"` (verificato sul sorgente dell'SDK).
   - Tools `…/webhooks/elevenlabs/tool`: NON firmati da ElevenLabs → tutti e 4 i tool
     hanno `X-Tool-Secret` in `api_schema.request_headers`.

5. **Warm transfer**: il system tool nativo `transfer_to_number` **non è ancora
   aggiunto**. Attenzione: convive male col webhook tool `transfer_to_human` (l'LLM
   rischia di chiamarne solo uno — `transfer_to_number` fa il bridge, `transfer_to_human`
   scrive su DB). Da decidere prima di aggiungerlo, insieme a `DEFAULT_OPERATOR_PHONE`
   (+39 329 9735269, cellulare di Giuseppe).

6. ✅ **Mock disattivato**: `FORCE_MOCK_VOICE=false` sul service api dal 2026-07-21,
   log di conferma `voice provider initialized provider="elevenlabs-sip"`.

7. ⚠️ **Ogni chiamata deve passare `internalCallId` fra le `dynamic_variables`.**
   ElevenLabs valida a inizio conversazione che *tutte* le variabili citate dai tool
   abbiano un valore: se ne manca una la conversazione muore subito con
   `termination_reason: "Conversation initialization failed"`, senza mai invocare
   l'LLM. I `dynamic_variable_placeholders` dell'agent **non bastano** per i tool.
   Vale anche per il futuro inbound. Si riproduce senza telefonare con
   `POST /v1/convai/agents/{id}/simulate-conversation`, che elenca le variabili
   mancanti.

8. ⏱️ `POST /internal/calls/start` resta **appeso finché la chiamata non è risposta**
   (~39 s misurati): l'API ElevenLabs è sincrona. Nessun timeout lato nostro, ma
   tenerlo presente se un giorno si mette un proxy o un timeout HTTP davanti.

### Priorità 2 — login dashboard e calendario

6. **Login dashboard**: già funzionante con credenziali hardcoded
   (`admin@lgt.it` / `lgt2026`, vedi `apps/dashboard/auth.ts` costanti
   `ADMIN_EMAIL` / `ADMIN_PASSWORD` in cima). Per cambiarle, edita quei valori
   e redeploya la dashboard. L'utente admin viene fatto upsert in DB al primo
   login (con role ADMIN), così le FK su ContactList/AuditLog/Bills funzionano.

7. **Google Calendar API** (separato dal login): c'è un flusso OAuth
   self-service nella dashboard.
   - Setup lato Altalogik: Google Cloud Console → OAuth client "Web
     application" con redirect URI
     `https://dashboard-production-9163.up.railway.app/api/calendar/callback`,
     poi su Railway dashboard + worker:
     ```
     GOOGLE_CLIENT_ID=...
     GOOGLE_CLIENT_SECRET=...
     ```
   - Setup lato cliente: login a dashboard come admin → home page mostra
     card "Google Calendar non collegato" con pulsante **Collega Google
     Calendar** → flusso OAuth → tokens salvati in tabella `Account`
     (provider=google, userId=admin user). Da quel momento il worker
     `calendar-create-event.ts` li legge da Account e crea eventi.
   - Route: `apps/dashboard/app/api/calendar/{connect,callback}/route.ts`
     + helper `apps/dashboard/lib/google-calendar.ts`. Scope minimo:
     `calendar.events` + `userinfo.email`.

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
   RESEND_FROM_EMAIL=noreply@lgt-solution.it   # o dominio LGT verificato
   ```

### Priorità 4 — compliance outbound (RPO)

10. **RPO (Registro Pubblico Opposizioni)**: obbligatorio per qualsiasi outbound
    commerciale verso utenti italiani (DPR 178/2010). Il worker ha già il client
    X.509 + cache 15gg + gate fail-closed in `batch-dial.ts`. Serve solo iscrivere
    LGT come operatore (https://www.registrodelleopposizioni.it) e configurare:
    ```
    RPO_ENABLED=true
    RPO_OPERATOR_CODE=...
    RPO_API_URL=https://.../verifica
    RPO_CERT_PATH=/data/certs/rpo.p12     # caricare il .p12 sul Railway volume
    RPO_CERT_PASSWORD=...
    ```
    Mentre RPO_ENABLED=false (default), il worker usa un mock che logga e tratta
    ogni numero come non opposto — utile in dev/mock mode, **inaccettabile in
    prod**. Quando le creds arrivano: prima di flippare `FORCE_MOCK_VOICE=false`
    deve essere già stato impostato `RPO_ENABLED=true` con cert valido.
    
    Nota stub: la SOAP envelope in `rpo-client.ts` è plausibile ma da allineare
    alla WSDL ufficiale quando si riceve il codice operatore. Input/output
    (E.164 → boolean) restano stabili.

### Priorità 5 — operativo continuativo

11. **Sentry** (raccomandato): error tracking per api+worker+dashboard. Crea progetto
    Sentry, copia DSN. Su Railway tutti i 3 service:
    ```
    SENTRY_DSN=https://...@sentry.io/...
    ```

12. **CI workflow**: il file `docs/ci-workflow.yml.template` contiene il workflow
    GitHub Actions (typecheck + build su PR/main). Per pushar lo a `.github/workflows/ci.yml`
    serve un token con scope `workflow`. Comando:
    ```
    gh auth refresh -h github.com -s workflow
    cp docs/ci-workflow.yml.template .github/workflows/ci.yml
    git add .github/workflows/ci.yml
    git commit -m "ci: re-add CI workflow"
    git push
    ```

13. **Custom domain** (opzionale): su Railway service dashboard → Settings → Custom
    Domain → CNAME a Railway. SSL automatico Let's Encrypt.

14. **Migrazioni Prisma "vere"**: ora il build di api fa `prisma db push` (no
    migration files). Quando lo schema cambia, generare le migration files
    localmente con `pnpm db:migrate -- --name <nome>` e committarle. Cambiare
    `RAILPACK_BUILD_CMD` di api da `db push` a `db:migrate:deploy`.

### Cose lasciate a iterazioni future

- **Comparatore tariffario** per le bollette (non richiesto dal preventivo, parking).
  Stub `SAVINGS_AVAILABLE` reminder pronto in `apps/worker/src/jobs/reminder-send.ts`.
  Se serve, scegliere fonte dati (manuale curata o API tipo Confronta Bollette).
- **Endpoint GDPR**: `/api/account/export` e `/api/account/delete`. Non nel preventivo.

## Login: credenziali via env var

Provider Auth.js: **Credentials** (vedi `apps/dashboard/auth.ts`).

La password **non è più nel sorgente** (2026-07-21): stava in chiaro in `auth.ts` e
quindi resta per sempre nella storia di git. Ora si legge da env var sul service
`dashboard`, con confronto a tempo costante e fail-closed (senza `ADMIN_PASSWORD`
in produzione nessuno entra, invece di ripiegare su un default noto):
```
ADMIN_EMAIL     (default 'admin@lgt.it')
ADMIN_PASSWORD  ← obbligatoria, impostata su Railway
ADMIN_NAME      (default 'Amministratore LGT')
```
Per cambiarla: `railway variables --service dashboard --set "ADMIN_PASSWORD=…"`.
Nessun redeploy del codice necessario. La vecchia `lgt2026` non funziona più.

**Note tecniche**:
- Session strategy = `jwt` (obbligatoria con Credentials provider, vedi Auth.js docs).
- Niente più `PrismaAdapter`, niente più tabelle `Session`/`Account`/`VerificationToken`
  usate per la session — la sessione è interamente in un JWT firmato con `AUTH_SECRET`.
- L'admin user viene fatto upsert in DB al primo login riuscito (così le FK
  `ContactList.uploaderId`, `AuditLog.userId`, ecc. continuano a funzionare).
- Niente più trapdoor `/api/dev-login`: cancellato. Niente più variabile
  `DEV_LOGIN_ENABLED` da gestire su Railway.

**Env var richiesta su Railway dashboard**: `AUTH_SECRET` (random 32+ byte,
genera con `openssl rand -base64 32`).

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

- Split in `auth.config.ts` (Edge-safe, providers vuoti) e `auth.ts` (Node
  runtime, con il Credentials provider che fa lookup Prisma in `authorize`).
  Senza split il middleware Edge crasha cercando di importare Prisma engines.
- **Session strategy `jwt`**: obbligatoria con Credentials provider (vedi
  Auth.js docs — Credentials NON supporta database sessions). Quindi niente
  `PrismaAdapter` qui dentro. Il JWT è firmato con `AUTH_SECRET`.
- **Middleware cookie-presence**: il middleware Edge non può fare lookup DB,
  quindi controlla solo la presenza del cookie `__Secure-authjs.session-token` /
  `authjs.session-token`. La validazione vera del JWT avviene server-side nei
  layout via `auth()` (Node runtime). Un cookie forgiato passa il middleware
  ma fallisce poi nel layout.
- `/signin/page.tsx` è marked `dynamic = 'force-dynamic'` perché usa
  `await searchParams` (Next.js 15 prerender error altrimenti).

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
7. Per testare la dashboard, fai login con `admin@lgt.it` / `lgt2026`
   (credenziali hardcoded in `apps/dashboard/auth.ts`). In incognito è meglio
   per evitare cookie sporchi.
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
| Aggiungere env var | `packages/shared/src/env.ts` (apiSchema o coreSchema), o `apps/worker/src/config.ts` se solo worker |
| Modificare check RPO | `apps/worker/src/lib/rpo-client.ts` (SOAP body), `rpo-cache.ts` (TTL 15gg) |
| Modificare apertura AI Act | `packages/shared/src/scripts/templates.ts` — il test in `templates.test.ts` esige che `assistente vocale`, `intelligenza artificiale\|ai`, `registrata` siano presenti in tutti i 3 firstMessage |

## Persone & ruoli

- **Cliente finale**: Giuseppe Luzzi (LGT Solution SRL, sede legale Via Santa Chiara 10, Selvazzano Dentro PD)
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

Ultimo aggiornamento: 2026-06-23, dopo:
- decisione piano telefono: numero IT del cliente in inoltro verso +1 Twilio US
  (alternative valutate e scartate: Twilio BYOC con DIDWW, Verified Caller ID
  +39 da trunk US bloccato da AGCOM 106/25/CONS, branded calling non disponibile
  in IT nel 2026)
- AI Act Art. 50: apertura disclosure AI ("assistente vocale AI… chiamata
  registrata") cablata nei 3 template + guard test in `templates.test.ts`
- RPO (Registro Pubblico Opposizioni): tabella `RpoCheck`, client X.509 mTLS
  (SOAP stub), cache 15gg, gate fail-closed in `batch-dial.ts`. Mock client
  finché `RPO_ENABLED=false`. 43 unit test verdi, typecheck verde su 5 pacchetti.
