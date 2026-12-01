# Proposal

## Why
Every feature (expense reports, attendance, leave, on-call) needs the same platform:
who the user is, what they may do along the hierarchy, working on a phone without connectivity,
and a user interface in the user's language. Building it once, before the first feature, keeps
features small and consistent.

## What Changes
- Sign-in through our own identity provider with local accounts, MFA and passkeys; external SSO pluggable later.
- User lifecycle managed from our admin console (invite, suspend, reactivate).
- Configurable tree hierarchy of managers and reports.
- Roles with scoped permissions (`own`, `subtree`, `all`) and time-boxed delegations.
- Offline-first client: local data, queued commands, background synchronization, conflict reporting.
- Mobile-first installable app shell.
- Localization: English and Italian shipped, translations overridable and extendable at runtime.

## Capabilities

### New Capabilities
- `identity-access`: sign-in, sessions, user lifecycle.
- `org-hierarchy`: the manager tree and its invariants.
- `access-control`: roles, scoped permissions, delegations, authorization decisions.
- `offline-sync`: local-first data, command queue, synchronization and conflicts.
- `localization`: locales, translation catalogs, runtime overrides, locale-aware formatting.
- `source-availability`: AGPL-3.0 compliance — source link for the running version, license notices.
- `data-protection`: GDPR — data classification, retention, export, erasure, audited access, data on devices.

### Modified Capabilities
None.

## Impact
New modules `org`, `authz`, `sync`, `i18n`; identity provider service in every environment;
client local store and service worker.

## Out of scope
External SSO configuration (supported by design, enabled later), push notifications, native store apps
(phase 2), multi-company tenancy.

## Dependencies
`establish-engineering-foundation`.
