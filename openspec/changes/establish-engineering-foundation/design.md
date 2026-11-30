# Design

## Context
Empty repository, public on GitHub. Most code will be produced by agents; humans decide and review.
The product must be mobile-first and offline-first, multi-language, vendor-independent.
Living architecture description: `docs/architecture.md`. This document records the decisions.

## Goals / Non-Goals

**Goals:**
- Any replaceable technology sits behind a port and can be swapped by writing an adapter.
- The architecture cannot erode silently: violations fail the build.
- Every merge to main that passes deep checks becomes a versioned release.
- Agents run every check and cannot weaken them; humans approve specs, plans and merges.

**Non-Goals:**
- Choosing the production hosting provider.
- Product features.

## Decisions

### D1 — TypeScript monorepo
- **Decision:** TypeScript (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, no `any`),
  Node 22 LTS, pnpm workspaces: `apps/api`, `apps/web`, `packages/{kernel,domain,contracts,contract-tests}`.
- **Rationale:** offline-first requires the same domain rules on the phone and on the server;
  one language means one domain implementation and one quality toolchain.
- **Alternatives considered:**

  | Option | Strengths | Weaknesses | Arch tests | Mutation |
  |--------|-----------|------------|------------|----------|
  | Kotlin + Spring/Ktor | strong typing, sealed classes, mature JVM | domain cannot be shared with the PWA | ArchUnit, Konsist | PIT |
  | Java + Spring | enterprise standard | verbose; same client limitation | ArchUnit | PIT |
  | C# / .NET | excellent tooling | same client limitation | ArchUnitNET | Stryker.NET |
  | Go | simple, single binary | weak domain modelling | go-arch-lint | gremlins |
  | Python | fast development | optional typing | import-linter | mutmut |

  Kotlin is the best alternative for a JVM-oriented team, at the cost of writing domain rules twice.
- **Consequences:** contract changes break server and client builds together (intended);
  npm supply chain needs scanning (D7).

### D2 — Modular monolith, hexagonal
- **Decision:** one backend deployable and one client app. Pure shared domain in `packages/domain`,
  application layer with inbound/outbound ports and use cases, adapters outside, one composition
  root per app. Every replaceable library is an adapter (HTTP framework, ORM, IdP, mail, PDF,
  signature, storage, local store, i18n, template editor). Each port has an in-memory and a real
  adapter passing the same contract suite.
- **Alternatives considered:** layered architecture (libraries leak into the domain); NestJS
  (domain coupled to decorators); microservices (operational cost).
- **Consequences:** more interfaces up front; swaps become local; domain tests run in milliseconds.

### D3 — Architecture tests in the build
- **Decision:** rules R1–R12 (`docs/architecture.md` §3.4) checked by dependency-cruiser (imports,
  cycles, library confinement), ArchUnitTS (adapter/contract presence, naming) and ESLint (no literal
  UI strings). Configuration in `governance/architecture/`. Part of `pnpm check` and of every pipeline.
- **Alternatives considered:** code review only (does not scale with agents); Nx module boundaries
  (ties us to Nx).

### D4 — Persistence
- **Decision:** PostgreSQL 16 everywhere (Docker Compose locally). Prisma inside the persistence adapter.
  Versioned migrations only; `db push` forbidden. Money in integer minor units + currency; calendar
  dates as `date`; instants as `timestamptz`; client-generated UUIDv7 ids; optimistic `version` column.
- **Alternatives considered:** Drizzle/Kysely (weaker migrations; swappable later); SQLite (diverges from production).

### D5 — Spec-driven development with OpenSpec, ATDD
- **Decision:** OpenSpec (pinned version) holds capabilities (`openspec/specs`) and changes
  (`openspec/changes`). No standalone ADRs: decisions live in each change's `design.md`, and the archive
  is the decision log. Scenarios use GIVEN/WHEN/THEN with stable IDs and level tags; a generator turns
  them into Gherkin features run by Cucumber at application level (in-memory adapters) and by
  Playwright for `@ui` scenarios (mobile and desktop viewports, `@offline` with network disabled).
  Undefined steps fail the build; every scenario must be bound to a test.
- **Alternatives considered:** hand-written `.feature` files (a second source of truth that drifts);
  ADR folder (grows without bound, disconnected from the specs it motivates).
- **Consequences:** specs must stay precise enough to execute; that precision is the point.

### D6 — Pipelines
- **Decision:** L0 (local and agent hooks, seconds), L1 (every push to a PR/MR branch, < 15 min),
  L2 (every merge to main, deep, gates the release), L3 (nightly/weekly). Exact checks and thresholds
  are specified in the `quality-gates` capability. Highlights: incremental mutation testing on L1, full
  mutation on L2, SAST (Semgrep, CodeQL), dependency and image scanning (osv-scanner, Trivy), SBOM,
  DAST (ZAP), accessibility, Lighthouse on a mobile profile, offline e2e, migration lint, OpenAPI and
  sync-protocol compatibility, license allowlist, secrets scanning.
- **Consequences:** higher CI cost, mitigated by caching, incremental L1 runs and parallel jobs.

### D7 — Releases
- **Decision:** squash merges with Conventional Commit PR titles; semantic-release on every fully green
  L2 run computes the version, publishes release notes aggregating the commits, tags `vX.Y.Z`, publishes
  a signed container image with SBOM and provenance. No bot commits to main. `0.x` until stable.
  Deploy to production requires human approval.
- **Alternatives considered:** release-please (a release PR per release: an extra human step we do not
  need, since deploy is already gated); manual tagging.

### D8 — Governance and agent enforcement
- **Decision:** defence in depth.
  1. Agent hooks (`.claude/settings.json`, `governance/agent-guard`): block writes to protected paths,
     bypass commands (`--no-verify`, force push, push to main, disabling hooks) and sensitive terms;
     a stop hook runs `pnpm check` and blocks completion until green. Unlocking requires an environment
     variable set by a human when starting the agent; agents cannot set it for their own process.
  2. Git hooks (lefthook) for everyone.
  3. CI as the authority: rules and thresholds read from the target branch, not from the PR;
     thresholds may only increase; protected paths need code-owner approval.
  4. Platform: protected main (PR required, squash only, required checks, code-owner review, no bypass,
     no force push); agents push only to their own branches and cannot approve.
- **Rationale:** local hooks stop accidents and well-meant shortcuts; only the server side is a guarantee.
- **Consequences:** changing a rule is a deliberate, human-reviewed PR.

### D9 — Public repository hygiene
- **Decision:** fictional data only in code, specs, tests and seeds; gitleaks on L0/L1; a sensitive-terms
  denylist kept **outside** the repository (local file in `.git/info/`, CI secret) checked on L0 and L1;
  commits authored with a no-reply identity.

## Risks / Trade-offs
- Heavy gates slow the first features → mitigated by starting small and caching.
- Local hook heuristics on shell commands can be bypassed by a determined process → CI and platform rules are authoritative.
- OpenSpec is young and moves fast → pinned version, upgrades via reviewed PRs.

## Open Questions
- Hosting platform for CI: stay on GitHub (current) or move to GitLab? Tools are equivalent; workflows differ.
- Production hosting (EU region) — to decide before the first deploy.
