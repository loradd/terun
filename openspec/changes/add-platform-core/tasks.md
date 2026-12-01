# Tasks

## 1. Acceptance tests first
- [ ] 1.1 Write failing acceptance tests for every scenario of this change

## 2. Identity
- [ ] 2.1 `TokenVerifier` port, OIDC adapter, in-memory adapter, contract suite
- [ ] 2.2 `IdentityDirectory` port, Zitadel adapter, in-memory adapter, contract suite
- [ ] 2.3 Sign-in flow in the client (PKCE), dev login guarded

## 3. Hierarchy and access control
- [ ] 3.1 Hierarchy domain with invariants; repository port and adapters
- [ ] 3.2 Policy `can()` with table tests; roles, permissions, delegations
- [ ] 3.3 Admin screens: users, hierarchy, roles, delegations (mobile-first)

## 4. Offline sync
- [ ] 4.1 Sync contracts and protocol version
- [ ] 4.2 Server: command ingestion, idempotency, change feed
- [ ] 4.3 Client: `LocalStore` (IndexedDB), command queue, sync triggers, conflict UI
- [ ] 4.4 Resumable file upload
- [ ] 4.5 Property-based convergence and idempotency tests

## 5. Localization
- [ ] 5.1 Catalog format, `en` and `it` bundles, ICU validation
- [ ] 5.2 Runtime overrides and new locales; admin screen
- [ ] 5.3 i18n checks in CI (parity, unused keys, literals, pseudo-locale run)

## 6. Data protection and source availability
- [ ] 6.1 Field classification and CI check; redaction in telemetry
- [ ] 6.2 Retention policies and scheduled job
- [ ] 6.3 Self-service export; erasure with restriction; audited reads
- [ ] 6.4 About screen with version and source link; license notices; version endpoint

## 7. Close
- [ ] 7.1 All scenarios green in CI
- [ ] 7.2 Archive the change
