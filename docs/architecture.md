# Terun — Architecture

> Status: **PROPOSED**. This is the single living architecture document.
> Decisions and the alternatives considered live in the `design.md` of each OpenSpec change
> (`openspec/changes/`, then `openspec/changes/archive/`): F = `establish-engineering-foundation`,
> P = `add-platform-core`, T = `add-travel-expense-report`. Behaviour lives in `openspec/specs/`.
> Already agreed in discussion: Zitadel as identity provider, hexagonal architecture
> enforced by build-time architecture tests, rules that agents must run but cannot change,
> English for all repository content, multi-language UI, mobile-first and offline-first.

## 1. Goal

A portal (installable on phones first, desktop too) to record and approve:

| Domain | Example | Approval |
|--------|---------|----------|
| Business trips & expense report | Trips of the month with expenses and receipts → signed monthly expense report (PDF) | Yes (monthly) |
| Attendance | 09:00–18:00, office / remote / client site | In the monthly report |
| Overtime | 2h on 12 March | Yes |
| Leave | 10–14 August, half days | Yes |
| Permits | 2h on 5 March | Yes |
| On-call | 8h passive availability, of which 1h active intervention | Yes |

Approvers come from a **configurable tree hierarchy**.
**First increment:** travel expense report (`openspec/changes/add-travel-expense-report`).

## 2. Proposed stack

| Concern | Choice | Decision |
|---------|--------|----------|
| Language | TypeScript `strict` (alternatives in F/D1) | F/D1 |
| Repository | pnpm workspaces monorepo | F/D1 |
| Architecture | Modular monolith, **hexagonal** (ports & adapters), architecture tests in the build | F/D2–D3 |
| Backend | Node 22 LTS; Fastify only as an HTTP adapter | F/D2–D3 |
| Database | PostgreSQL 16 everywhere; Prisma with versioned migrations, only as an adapter | F/D4 |
| Client | **Mobile-first** React PWA; Capacitor for app stores later | P/P6 |
| Identity | **Zitadel** (self-hosted, OIDC); users managed by us; corporate SSO pluggable later | P/P1–P2 |
| Authorization | Ours: roles + scoped permissions + hierarchy + delegations | P/P1–P2 |
| Email | Provider-independent (SMTP adapter); visual drag & drop template editor (Puck) | T/T6 |
| Specs / tests | OpenSpec specs; scenarios executed as acceptance tests (ATDD) | F/D5 |
| Dev toolchain | TypeScript 7 (type check only, Node type stripping), Vitest, Cucumber.js, StrykerJS, commitlint, lefthook, OpenSpec CLI | F/D1 |
| Quality / CI | Layered pipelines: MR, merge to main (deep), nightly; mutation testing | F/D6 |
| Releases | Conventional Commits (linted); alpha on every green main, release train to beta and stable | F/D7 |
| Platform | GitHub: Actions, Issues/Projects, Releases, GHCR, Pages (PR previews), code scanning | F/D10–D12 |
| Governance | Protected rules: agents must run them and cannot modify them | F/D8–D9 |
| Offline | **Offline-first**: local store + command queue + change feed sync | P/P4–P5 |
| i18n | English source, ICU messages, translations configurable at runtime | P/P7 |

## 3. Hexagonal architecture

### 3.1 Principle
Domain and use cases know **no** replaceable library or technology. Every point of
variability is a **port** (an interface owned by our code) with one or more **adapters**
(implementations using a library). Wiring happens in exactly one place per app:
the *composition root*.

```
          ┌───────────────────────── driving adapters ─────────────────────────┐
          │ HTTP (Fastify)   sync endpoint   jobs   │  UI (React)   SW / sync     │
          └──────────────────────┬──────────────────────────────────────────────┘
                                 ▼ inbound ports (use cases)
           ┌──────────────────────────────────────────────────┐
           │ application: use cases, orchestration            │
           │   ┌──────────────────────────────────────────┐   │
           │   │ domain (shared by server AND client):    │   │
           │   │ entities, value objects, state machines, │   │
           │   │ policies, calculations, events — pure    │   │
           │   └──────────────────────────────────────────┘   │
           └──────────────────────┬───────────────────────────┘
                                  ▼ outbound ports
          ┌───────────────────────── driven adapters ──────────────────────────┐
          │ Prisma/Postgres  Zitadel  SMTP  PDF  S3  React Email │ IndexedDB  HTTP │
          └─────────────────────────────────────────────────────────────────────┘
```

The domain is **shared between server and client**: offline, the phone computes totals,
validates input and checks allowed state transitions with exactly the same code the
server uses. The server remains the authority (P/P4).

### 3.2 Folder layout

```
packages/
  domain/<module>/            # pure domain, used by api and web: no libraries, no I/O, no node:*
  kernel/                     # pure cross-cutting types: Result, Money, LocalDate, DateRange, errors
  contracts/                  # API and sync contracts (Zod schemas), OpenAPI generation
  contract-tests/             # test suites every adapter of a port must pass
  acceptance/                 # dev tooling: OpenSpec scenarios → validated Gherkin features → acceptance runners
apps/api/src/
  modules/<module>/
    application/
      ports/in/               # use case interfaces (what the module offers)
      ports/out/              # outbound interfaces (what the module needs)
      usecases/               # use case implementations
    index.ts                  # public API of the module (inbound ports, DTOs, events)
  adapters/
    in/http/fastify/          # routes, input validation, error → HTTP mapping
    in/sync/                  # command ingestion and change feed
    out/<capability>/<technology>/   # e.g. out/mail/smtp, out/identity/zitadel, out/persistence/prisma
    out/<capability>/memory/  # in-memory adapters for tests
  bootstrap/                  # composition root: the only place importing adapters
apps/web/src/
  application/                # client use cases (record expense, submit report, approve, ...)
  ports/                      # LocalStore, SyncTransport, FileCapture, Translator, ...
  adapters/                   # IndexedDB (Dexie), HTTP, camera, i18next, Puck editor, ...
  ui/                         # mobile-first components and screens
  bootstrap/                  # client composition root
```

Modules: `org` (users, hierarchy), `authz`, `expenses` (trips, expenses, expense reports),
`notifications` (templates, outbox), `i18n` (translation catalogs), `sync`;
later `attendance`, `leave`, `on-call`, `reports`.

### 3.3 Points of variability (outbound ports)

| Port | Responsibility | First adapter | Foreseen alternatives |
|------|----------------|---------------|-----------------------|
| `TokenVerifier` | Verify OIDC tokens → `Principal` | Generic OIDC (discovery + JWKS) pointed at Zitadel | Keycloak, Entra ID, any OIDC |
| `IdentityDirectory` | Create, invite, suspend users; reset MFA | Zitadel management API | Keycloak admin API |
| Repositories + `UnitOfWork` | Transactional persistence | Prisma + PostgreSQL | in-memory (tests) |
| `Outbox` | Reliable events and deliveries | Postgres outbox table | message broker |
| `ChangeFeed` | Per-user change stream for sync | Postgres change log table | logical replication |
| `MailSender` | Send email | SMTP (Nodemailer); Mailpit in dev | provider HTTP API |
| `TemplateRenderer` | `TemplateDocument` (our JSON) → localized HTML + text | React Email | MJML |
| `DocumentRenderer` | Expense report PDF | HTML → PDF with headless Chromium | Gotenberg, pdf-lib |
| `DocumentSigner` | Sign the expense report | Simple electronic signature: authenticated approval + PDF hash + audit trail | Advanced/qualified e-signature provider |
| `FileStorage` | Receipts and generated PDFs | S3-compatible (MinIO locally) | filesystem, Azure Blob |
| `MalwareScanner` | Scan uploaded files | ClamAV | storage provider scanning |
| `MileageRatePolicy` | Mileage reimbursement per km | Rate configured by admins | official per-vehicle tables |
| `ExchangeRateProvider` | Currency conversion | Manual entry | ECB rates |
| `TranslationCatalog` | Bundled + admin-overridden messages | Bundled JSON + Postgres overrides | external TMS |
| `Clock`, `IdGenerator` | Time, identifiers (UUIDv7) | System | deterministic in tests |
| `Telemetry` | Structured logs, traces, metrics with redaction | OpenTelemetry | vendor exporters |
| `FeatureFlags` | Flag evaluation, synced to devices | OpenFeature-compatible, flags in Postgres | hosted flag service |
| Client `LocalStore` | Offline data on device | IndexedDB (Dexie) | SQLite (Capacitor) |
| Client `SyncTransport` | Push commands, pull changes | HTTPS | — |
| Client `FileCapture` | Camera / file picker, compression | Browser media APIs | Capacitor Camera |
| Client `Translator` | Message formatting | i18next + ICU | FormatJS |
| Client `TemplateEditor` | Visual template editing | Puck | EmailBuilder.js, GrapesJS |

Each port has a **contract test suite** in `packages/contract-tests`: the in-memory adapter
and the real one must pass the same tests. That is what makes an adapter truly replaceable.

### 3.4 Architecture rules (enforced in the build)

| # | Rule |
|---|------|
| R1 | `packages/domain` and `packages/kernel` import only themselves. No npm packages, no `node:*`, no browser globals. |
| R2 | `application/` imports only domain, kernel, contracts, its own ports, and other modules' `index.ts`. |
| R3 | Adapters import ports and libraries; never use case internals; never other adapters. |
| R4 | Only `bootstrap/` imports adapters. |
| R5 | A module imports another module only through its `index.ts`. |
| R6 | No circular dependencies at any level. |
| R7 | Every third-party library is confined to its adapter folder (e.g. `nodemailer` only in `adapters/out/mail/smtp`, `@prisma/*` only in `adapters/out/persistence/prisma`, `fastify` only in `adapters/in/http/fastify`, `dexie` only in the IndexedDB adapter, `@measured/puck` only in the editor adapter, `i18next` only in the translator adapter). |
| R8 | Every outbound port has a real adapter, an in-memory adapter and a contract suite run against both. |
| R9 | `ui/` never calls `fetch` or storage APIs directly; the web app never imports from `apps/api`. |
| R10 | `packages/contracts` depends only on `zod` and the kernel. |
| R11 | Naming conventions: `*.port.ts`, `*.usecase.ts`, `*.adapter.ts`, `*.contract.ts`. |
| R12 | No user-facing string literals in `ui/` or in templates: everything goes through message keys. |
| R13 | Domain and application never read ambient time, randomness or environment; only `Clock` and `IdGenerator`. |
| R14 | Money, calendar dates and identifiers use branded domain types, never plain `number`/`string`. |
| R15 | Expected failures are typed results, not exceptions; no unjustified casts or non-null assertions. |
| R16 | Every use case declares its permission and is reached only through the authorization policy. |
| R17 | Every inbound adapter validates input with the shared contracts before calling a use case. |
| R18 | Every persisted field is classified (`personal`, `special`, `non-personal`); telemetry redacts personal fields. |
| R19 | UI uses design-system components and tokens only; every screen has loading/empty/error/offline/populated stories. |
| R20 | Every package and module has its agent guidance file. |

Tools: **dependency-cruiser** (R1–R7, R9, R10), **ArchUnitTS** tests (R8, R11, R16–R18, R20),
ESLint (R12–R15, R19) with the strict type-checked preset and custom rules, Storybook checks (R19).
R7 applies to runtime libraries; development tools (F/D1 toolchain) live in dev dependencies and are never
imported by production (non-test) code, a rule dependency-cruiser will check together with R1–R7 (F/D3).
Rule configuration lives in `governance/`, a protected folder (F/D8). Generators produce code that satisfies
every rule by construction (F/D13).

### 3.5 Identity and authorization

```
 Phone / browser        Zitadel (ours)                    Terun API
 ───────────────        ──────────────                    ─────────
 OIDC + PKCE login ──▶  local accounts, MFA, passkeys
                        (later: Entra / Google / SAML SSO)
          ◀──────────── access + refresh token
 sync / API Bearer ───────────────────────────────────▶  TokenVerifier (port)
                                                          → Principal → authorization policy
```

- **Who you are**: Zitadel behind `TokenVerifier` and `IdentityDirectory`.
  Users are created, invited and suspended from our admin console.
  Future SSO = add an external identity provider in Zitadel; the app does not change.
- **What you can do**: the `authz` module, entirely ours, in the application database.
  - Configurable roles → `resource:action` permissions with a **scope**:
    `own`, `subtree` (direct and indirect reports), `all`.
    Example: a manager holds `expense-report:approve@subtree`.
  - Temporary **delegations** (e.g. a substitute while the manager is on leave).
  - One pure policy function `can(principal, action, resource)` in the domain,
    table-tested on every combination; the permission matrix is generated into the docs.
  - Invariants: nobody approves their own requests; no cycles in the hierarchy.

### 3.6 Offline-first and mobile-first (P/P4–P6)
- Every feature is designed, built and tested **phone first**; desktop is a wider layout.
- The client reads from its local store and writes **commands** applied optimistically with the
  shared domain, queued, and pushed when online; the server re-validates and is authoritative.
  Changes flow back through a per-user change feed.
- Receipts can be photographed offline; files are stored on the device and uploaded later.
- Only a few actions need the network to *complete* (final PDF generation, sending email,
  user administration, publishing templates); they can still be *requested* offline and queue.

### 3.7 State, audit, reliable email
- Declarative state machines in the domain; every transition emits an event and an audit entry.
- State changes and outgoing messages are saved **in the same transaction** (outbox);
  a worker delivers with retries, backoff and idempotency keys.
- **Communications** section for managers: drag & drop editor (Puck, as a client adapter) over a
  palette of email-safe blocks, typed variables, preview, test send, versioning with rollback.
  Templates are our own JSON, independent from the editor (T/T6).

### 3.8 Internationalization (P/P7)
- All source, docs and message keys in English. UI ships with `en` and `it`.
- Messages use ICU MessageFormat; admins can override any message and add locales at runtime;
  catalogs are versioned and cached offline.
- Emails and PDFs are rendered in the recipient's locale; dates, numbers and currency via `Intl`.

## 4. Out of scope for now
Multi-company tenancy (Zitadel supports it; the app ignores it until needed),
direct payroll integration, receipt OCR, push notifications (planned with Capacitor).
