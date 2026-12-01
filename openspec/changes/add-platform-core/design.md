# Design

## Context
Proposal explains the motivation. This change sets the platform every feature relies on.
Architecture: `docs/architecture.md`.

## Goals / Non-Goals
**Goals:** vendor-independent identity; authorization fully ours; every feature usable on a phone
and offline; runtime-configurable translations.
**Non-Goals:** native apps, push notifications, multi-tenancy.

## Decisions

### P1 — Identity provider: Zitadel behind ports
- **Decision:** self-hosted Zitadel (PostgreSQL) via OIDC (Authorization Code + PKCE).
  Ports: `TokenVerifier` (generic OIDC: discovery + JWKS), `IdentityDirectory` (invite, suspend, reactivate,
  reset MFA). Internal user linked by `issuer` + `sub`. Fake login only with `AUTH_MODE=dev`;
  startup fails if enabled in production.
- **Rationale:** users managed by us, MFA and passkeys without writing security code, SSO later as configuration,
  light to operate, API-first, event-sourced audit.
- **Alternatives considered:** Keycloak (more mature, Apache 2.0, strong LDAP/AD; heavier, less API-first);
  in-process auth library (more security code of ours); vendor IdP such as Entra ID (vendor lock-in).
- **Consequences:** one more service to operate; license (AGPL-3.0 since v3, to verify) acceptable for
  unmodified use as a separate service.

### P2 — Authorization in our domain
- **Decision:** roles → `resource:action@scope` permissions; scopes `own | subtree | all`; delegations with
  validity window; one pure policy `can(principal, action, resource)` shared by server and client.
  The client uses it only to show or hide actions; the server decides.
- **Alternatives considered:** permissions in the IdP (couples us to it, no hierarchy scopes);
  policy engines such as OPA/Cedar (powerful, but an extra runtime; the policy port allows adopting one later).

### P3 — Hierarchy storage
- **Decision:** adjacency list (`manager_id`) with recursive queries; subtree checks cached per sync batch.
- **Alternatives considered:** closure table (faster reads, heavier writes; adoptable behind the repository port).

### P4 — Offline-first sync: commands up, changes down
- **Decision:** the client reads from a local store (`LocalStore` port; IndexedDB adapter now, SQLite with
  Capacitor later). User actions are **commands** with client-generated UUIDv7 ids, applied optimistically
  through the shared domain and queued. The client pushes commands in order; the server executes each through
  the same use cases (idempotent by command id) and answers `applied`, `rejected(reason)` or `conflict`.
  The client pulls a per-user **change feed** from a cursor; the feed is filtered by authorization (own data,
  subtree data for managers). Triggers: app start, coming online, foreground, periodic, Background Sync where available.
  Files (receipts) are stored on the device and uploaded in resumable chunks; commands reference them by id.
- **Rationale:** approval workflows and permissions need a server authority; commands map 1:1 to use cases
  and keep conflict handling explicit.
- **Alternatives considered:** PowerSync, ElectricSQL, Replicache/Zero, RxDB (row-level replication: faster to
  start, but authorization and state-machine rules become harder to express; the `SyncEngine` port keeps
  adoption possible); CRDTs such as Automerge/Yjs (designed for collaborative editing, not approvals).
- **Consequences:** protocol versioning (the server accepts the previous minor version); property-based tests
  for convergence and idempotency.

### P5 — Session offline
- **Decision:** the client keeps working on local data when the access token has expired; it refreshes with
  rotating refresh tokens before syncing. Logout or user switch wipes the local store. In phase 2, tokens move
  to Keychain/Keystore.

### P6 — Mobile-first shell
- **Decision:** React + Vite PWA, Workbox precaching, bottom navigation, touch targets ≥ 44 px, camera capture.
  Capacitor in phase 2 reuses the code; only adapters change.
- **Alternatives considered:** React Native / Expo (second UI); Flutter (another language, no shared domain).

### P7 — Localization
- **Decision:** English message keys and source; ICU MessageFormat; bundled catalogs `en`, `it`; admins override
  any message and add locales at runtime; catalogs versioned, served with an ETag and cached offline.
  `Translator` port (i18next + ICU adapter on the client); `TranslationCatalog` port on the server.
  Overrides must keep the same ICU arguments as the source message. Formatting via `Intl` with the user's
  locale and time zone.
- **Alternatives considered:** FormatJS (ICU-native, less flexible runtime loading); external TMS (later, as an adapter).

### P8 — Data protection by design
- **Decision:** a classification annotation on every persisted field (`personal`, `special`, `non-personal`) checked in
  CI; telemetry redaction driven by the same classification; retention policies per data category run by a scheduled
  job; self-service export; erasure as anonymization plus restriction for records under legal retention; audit of
  reads of other people's personal data; device data scoped by authorization and wiped on sign-out or suspension.
- **Rationale:** expense, travel and working-time data of employees is personal data; the GDPR requires minimization,
  storage limitation, access rights and accountability.
- **Open questions:** legal retention periods for expense records and receipts in the target countries; whether a
  data protection impact assessment is required before production.

### Threat review
| Threat | Mitigation | Verified by |
|--------|------------|-------------|
| Stolen phone exposes data | local data scoped by authorization, wiped on sign-out/suspension; phase 2 encrypted store | OS-006, DP-006 |
| Stale permissions used offline | server re-authorizes every command | AC-006 |
| Replayed sync commands | idempotency by command id | OS-003 |
| Token theft | short-lived access tokens, rotating refresh tokens, PKCE | IA-004 |
| Privilege escalation via hierarchy edits | admin-only, audited, cycle checks | HI-002, HI-005 |
| Personal data in logs | classification-driven redaction | SD-004 |

## Risks / Trade-offs
- iOS PWAs lack Background Sync and may evict storage → sync on open, warn when unsynced data is old; phase 2 fixes it.
- Custom sync protocol is code we own → strict contracts, property tests, versioning.

## Open Questions
- Which roles exist on day one besides employee, manager and admin (e.g. payroll/back-office read-only)?
- Should managers be able to approve offline (queued) or only online? Proposed: queued, server re-validates.
