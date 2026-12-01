# Proposal

## Why
Terun will be built largely by AI agents under human oversight ("human over the loop").
Before any feature, we need the technical foundation and the guard rails that keep
agent-written code reviewable, replaceable and releasable: architecture rules checked in the
build, deep quality gates, automated semantic releases, and rules agents must run but cannot change.

## What Changes
- Monorepo skeleton (API, PWA client, shared domain, contracts, contract tests) with a hexagonal layout.
- Architecture rules R1–R12 executed as tests in every build.
- Spec-driven workflow with OpenSpec; scenarios become executable acceptance tests (ATDD).
- Layered pipelines: L0 local/agent, L1 every PR/MR push, L2 every merge to main (deep), L3 nightly.
- Conventional Commits linted (scopes = capabilities); alpha pre-release on every fully green main pipeline;
  scheduled release train promoting to beta and stable after human approval; production deploy stays a human decision.
- Work tracked on GitHub: epics and task issues generated from changes, project board, releases announced on issues.
- Development entirely from a phone: cloud agent sessions, in-browser PR previews, phone-readable PR evidence.
- Everything on GitHub (Actions, Projects, Issues, Releases, Packages, Pages, code scanning); open-source repository hygiene.
- Governance: protected rule files, agent hooks, base-branch rules in CI, code owners, ratcheting thresholds,
  sensitive-data checks for a public repository.

## Capabilities

### New Capabilities
- `architecture-boundaries`: dependency and structure rules of the hexagonal architecture, enforced in the build.
- `spec-driven-acceptance`: specs as the source of truth and their scenarios as executable acceptance tests.
- `quality-gates`: the checks each pipeline level runs and the thresholds that block a merge or release.
- `release-management`: linted Conventional Commits, versions, release notes, alpha/beta/stable release train.
- `agent-governance`: what agents must run, what they cannot change, and how humans keep control.
- `work-tracking`: OpenSpec changes mirrored as GitHub epics, task issues and train milestones.
- `feature-flags`: unfinished capabilities behind expiring flags, so main can always ride the release train.
- `development-golden-path`: generators, reference module, per-area agent guidance, generated docs without drift.
- `security-architecture`: authorization on every use case, boundary validation, no personal data in telemetry, threat reviews.
- `observability`: structured, correlated telemetry behind a port; health and readiness; client error reporting.
- `ui-consistency`: design system, every screen state, visual review of UI changes, accessibility lint.
- `supply-chain-security`: dependency cool-down, blocked install scripts, dependency health review, signed commits.
- `mobile-development-workflow`: the whole loop doable from a phone (cloud agents, PR previews, phone-readable evidence).

### Modified Capabilities
None.

## Impact
- New repository structure, root tooling, CI workflows, branch protection settings (applied by a human).
- No product behaviour yet.

## Out of scope
Product features (see `add-platform-core`, `add-travel-expense-report`), production hosting choices.

## Dependencies
None. Every other change depends on this one.
