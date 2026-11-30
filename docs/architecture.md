# Terun — Architettura

> Stato: **PROPOSTA** — da approvare prima di scrivere codice applicativo.
> Ogni scelta qui sotto ha un ADR in `docs/adr/` con alternative e conseguenze.

## 1. Obiettivo

Portale (web, poi mobile) per registrare e approvare:

| Dominio            | Esempio                                                     | Approvazione |
|--------------------|-------------------------------------------------------------|--------------|
| Trasferte          | Milano → Torino, cliente X, 2 giorni, km + spese            | Sì           |
| Presenze           | 09:00–18:00, sede/remoto/cliente                            | Nel resoconto mensile |
| Straordinari       | 2h il 12/03                                                 | Sì           |
| Ferie              | 10–14 agosto, mezze giornate                                | Sì           |
| Permessi           | 2h il 05/03                                                 | Sì           |
| Reperibilità       | 8h passive di cui 1h di intervento attivo                   | Sì           |
| Resoconto mensile  | Riepilogo inviato al responsabile a fine mese               | Sì           |

Gli approvatori sono definiti da una **gerarchia configurabile ad albero**
(ogni utente ha al più un responsabile diretto).

**Primo incremento:** trasferte, dall'inserimento all'approvazione fino
all'invio di una mail nel formato configurato (spec `docs/specs/001-trasferte.md`).

## 2. Stack proposto

| Livello          | Scelta                                                | ADR  |
|------------------|-------------------------------------------------------|------|
| Linguaggio       | TypeScript `strict` ovunque                           | 0001 |
| Repo             | Monorepo pnpm workspaces                              | 0001 |
| Contratti        | Zod in `packages/shared` → tipi + validazione + OpenAPI | 0002 |
| Backend          | Node 22 LTS + Fastify, monolite modulare              | 0002 |
| Database         | PostgreSQL 16 (anche in locale, via Docker Compose)   | 0003 |
| ORM / migrazioni | Prisma, **migrazioni versionate** (`migrate`, mai `db push`) | 0003 |
| Frontend         | React + Vite + TanStack Query + React Router, PWA     | 0004 |
| Mobile           | Fase 1 PWA installabile; fase 2 Capacitor sullo stesso codice | 0004 |
| Autenticazione   | **Account aziendale Microsoft** (Entra ID, OIDC + PKCE via MSAL); login fittizio solo in dev | 0005 |
| Email            | Template configurabili + outbox transazionale + SMTP (Mailpit in dev) | 0006 |
| Test             | Vitest (unit/integrazione con Postgres reale), Playwright (e2e) | 0007 |
| Qualità          | ESLint + Prettier, lefthook, GitHub Actions, gitleaks, audit dipendenze | 0007 |

## 3. Pattern architetturali

### 3.1 Monolite modulare
Un solo deployable, diviso in moduli con confini espliciti. Un modulo
non importa gli interni di un altro: comunica tramite la sua API pubblica
(`index.ts`) o tramite eventi di dominio.

```
apps/
  api/
    src/
      modules/
        org/          # utenti, gerarchia ad albero, ruoli
        approvals/    # motore di approvazione generico (chi può approvare cosa)
        trips/        # trasferte  ← primo modulo
        notifications/# template email, outbox, invio
        attendance/   # (dopo) presenze, straordinari, permessi, ferie, reperibilità
        reports/      # (dopo) resoconto mensile
      platform/       # db, auth, logging, config, errori HTTP
  web/                # React PWA
packages/
  shared/             # schemi Zod, enum, regole di calcolo pure
```

### 3.2 Struttura interna di un modulo (esagonale "leggera")

```
modules/trips/
  domain/         # entità, macchina a stati, calcoli (funzioni pure, niente I/O)
  application/    # casi d'uso: submitTrip, approveTrip... orchestrano domain + porte
  infra/          # repository Prisma, adapter esterni
  http/           # route Fastify: validazione Zod → caso d'uso → DTO
  index.ts        # API pubblica del modulo
```

Motivo: la logica che conta (stati, importi, permessi) sta in `domain/`
ed è testabile senza database. Un revisore umano sa dove guardare.

### 3.3 Macchina a stati esplicita
Ogni richiesta segue transizioni dichiarate in un'unica tabella, non
`if` sparsi:

```
DRAFT ──submit──▶ SUBMITTED ──approve──▶ APPROVED ──(email inviata)──▶ CLOSED
  ▲                   │  └──reject──▶ REJECTED
  └──────reopen───────┘  (solo il richiedente, solo da SUBMITTED o REJECTED)
SUBMITTED/DRAFT ──cancel──▶ CANCELLED
```

Ogni transizione scrive una riga in `audit_log` (chi, quando, da→a, nota).

### 3.4 Gerarchia e approvazioni
- Albero come *adjacency list* (`user.manager_id`), letture con CTE ricorsiva.
- Invarianti: niente cicli, un solo responsabile diretto, nessuno approva le proprie richieste.
- Approvatore di default: responsabile diretto. Gli antenati possono approvare (escalation, assenze).
- Il motore `approvals` è generico: ogni tipo di richiesta registra le proprie regole.

### 3.5 Autenticazione con account Microsoft

```
 Browser / app            Microsoft Entra ID                API Terun
 ─────────────            ──────────────────                ─────────
 MSAL: login ──────────▶  login aziendale (MFA, SSO)
           ◀──────────── access token (aud = API Terun)
 GET /api/... Bearer ───────────────────────────────────▶  verifica firma (JWKS),
                                                            issuer = tenant, aud, scadenza
                                                            → utente interno (oid)
```

- App registrata **single-tenant**: entrano solo gli account del tenant aziendale.
- Il frontend non vede password: usa MSAL (Authorization Code + PKCE).
  La stessa libreria esiste per iOS/Android, quindi il passaggio a mobile non cambia il flusso.
- L'API valida i token con le chiavi pubbliche di Entra e collega l'utente
  tramite `oid` (identificativo stabile), non tramite email.
- Primo accesso: l'utente viene creato automaticamente (*just-in-time*) se
  appartiene al tenant; un amministratore lo colloca poi nella gerarchia.
- Ruoli applicativi (es. `Admin`) definiti come *App roles* in Entra e letti dal token.
- Opzione: importare il responsabile da Microsoft Graph (`/users/{id}/manager`)
  per precompilare l'albero, che resta comunque modificabile nel portale.
- In locale e nei test si usa un provider fittizio attivabile **solo** con
  `AUTH_MODE=dev`; in produzione l'avvio fallisce se è attivo.

### 3.6 Email: template + outbox
- Template per tipo evento (es. `trip.approved`) salvati in DB e versionati:
  destinatari, oggetto, corpo (Handlebars), allegati (CSV/PDF).
- Anteprima obbligatoria nel portale prima di salvare un template.
- La transizione di stato e l'inserimento in `outbox` avvengono **nella stessa
  transazione**; un worker invia con retry e idempotenza. Niente mail perse
  o duplicate se il server si riavvia.

### 3.7 Contratti condivisi
Gli schemi Zod in `packages/shared` sono l'unica fonte di verità:
validano l'input sul server, tipizzano il client e generano l'OpenAPI.
Una divergenza fra client e server diventa un errore di compilazione.

## 4. Fuori ambito per ora
Multi-azienda, integrazione paghe, OCR scontrini, notifiche push,
app native. Sono possibili più avanti senza rifare l'architettura.
