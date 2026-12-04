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
- **Development toolchain** (dev dependencies only, never imported by production code, i.e. non-test sources;
  versions locked by `pnpm-lock.yaml` and installed only after `minimumReleaseAge`, D17):
  - TypeScript 7 for type checking only; Node ≥ 22.18 runs `.ts` files directly through native type stripping,
    so sources use erasable syntax only (no enums, namespaces or parameter properties) and no build step;
  - Vitest for unit tests of TypeScript packages; the Node test runner (`node --test`) for governance scripts;
    Cucumber.js (`@cucumber/cucumber`) runs the generated acceptance features (D5); StrykerJS with its Vitest
    runner for mutation testing (D6); commitlint and lefthook for commit rules (D7, D8); the OpenSpec CLI for
    spec validation (D5); gitleaks for secrets scanning (D9), a system binary rather than an npm package;
  - StrykerJS rewrites `tsconfig` files through the TypeScript JS API, which TypeScript 7 does not ship: runs
    start at the repository root, which has no `tsconfig.json`, so the rewrite is skipped. Adding a root
    `tsconfig.json` needs a decision (a TypeScript 5 dev dependency for StrykerJS, or in-place runs);
  - alternatives considered: Jest instead of Vitest (typically slower; native ESM support still behind an
    experimental flag); hand-written step runners instead of Cucumber.js (would re-implement Gherkin parsing
    and reporting); no maintained alternative to StrykerJS for mutation testing of TypeScript.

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
  Every scenario is parsed on every run; scenarios listed as implemented are executed strictly, and their
  undefined steps fail the build (implementation ratchet, below).
- **Alternatives considered:** hand-written `.feature` files (a second source of truth that drifts);
  ADR folder (grows without bound, disconnected from the specs it motivates).
- **Consequences:** specs must stay precise enough to execute; that precision is the point.
- **Implementation ratchet** (capability `spec-driven-acceptance`, SA-008..SA-013):
  - running all scenarios strictly while behaviour does not exist yet would keep main red; instead every generated
    feature is parsed on every run, and only scenarios listed in `packages/acceptance/implemented.json` are executed
    strictly; unknown or malformed ids fail the run;
  - an id means *all* tagged levels of the scenario pass (`@app`, `@api`, `@ui` on phone and desktop, `@offline`):
    a scenario with `@ui` is listed only once the UI runner and the screen exist; no per-level entries, to keep it simple;
  - the list only grows (ratchet check, task 3.4); the only exception is a scenario whose text is modified or removed,
    or whose requirement is renamed, by a change in the same pull request: its id is removed there (the only file
    outside `openspec/` a spec PR may touch) and listed again when the new behaviour passes;
  - a change is archived only when all its scenarios are listed and green on main (archive check, task 1.3);
  - in L1/L2 "acceptance" means: parse every feature and run the implemented scenarios strictly — L1 all implemented
    `@domain`/`@app`/`@api` scenarios plus the implemented `@ui` scenarios of screens touched by the pull request
    (QG-002); L2 all of them, in every locale;
  - known limits, handled by review until a check exists: "all tagged levels pass" before listing (the runner does not
    yet distinguish levels); a scenario changed by two active changes at once (the last one wins in generation);
    scenario ids are unique per capability, while the list is global (no collision today; prefixes are distinct);
  - ATDD blind spot accepted: a scenario not yet listed is never seen failing in CI; the implementer sees it fail
    locally by listing it before writing the steps.

### D6 — Pipelines
- **Decision:** L0 (local and agent hooks, seconds), L1 (every push to a PR/MR branch, < 15 min),
  L2 (every merge to main, deep, gates the release), L3 (nightly/weekly). Exact checks and thresholds
  are specified in the `quality-gates` capability. Highlights: incremental mutation testing on L1 and full
  mutation on L2 (StrykerJS, D1), SAST (Semgrep, CodeQL), dependency and image scanning (osv-scanner, Trivy), SBOM,
  DAST (ZAP), accessibility, Lighthouse on a mobile profile, offline e2e, migration lint, OpenAPI and
  sync-protocol compatibility, license allowlist, secrets scanning.
- **Consequences:** higher CI cost, mitigated by caching, incremental L1 runs and parallel jobs.

### D7 — Conventional Commits and release train
- **Decision:**
  - Squash merges; PR title = commit message, linted (commitlint, conventional config) in the commit-msg
    hook and in L1. Scopes are restricted to capability names (read from `openspec/`) plus technical scopes
    `ci`, `deps`, `governance`, `release`, `docs`, `repo`, so the changelog maps to capabilities.
  - **Channels** (semantic-release with channel branches):

    | Channel | Branch | Version | Produced | Environment |
    |---------|--------|---------|----------|-------------|
    | alpha | `main` | `X.Y.Z-alpha.N` | every fully green L2, automatic | alpha (auto-deploy, dogfooding) |
    | beta | `beta` | `X.Y.Z-beta.N` | release train cut, human-approved fast-forward of `beta` to a green main commit | beta (pilot users) |
    | stable | `stable` | `X.Y.Z` | after soak period (default 7 days) with no `release-blocker`, human-approved fast-forward | production, deploy approved by a human |

  - **Train**: a scheduled workflow (default every second Monday) opens a "Release train X.Y" issue with the
    changelog, the candidate commit and the checklist; approving its environment gate performs the promotion.
  - **Hotfix**: fix on main first, then cherry-pick PR to `beta` or `stable` → patch release on that channel.
  - **Build once, promote by digest**: images are built per main commit and tagged by SHA; channels retag the same
    digest; signatures (cosign keyless), SBOM and provenance refer to the digest. No release commits to main.
  - Released issues and PRs get a comment and a `released:<channel>` label.
  - Future store apps map naturally: alpha → internal testing / TestFlight internal, beta → closed testing /
    TestFlight external, stable → staged production rollout.
  - **Nightly gate**: only commits that passed both L2 and the nightly L3 suite are eligible for beta and stable;
    a failing nightly opens a `release-blocker` issue that closes itself when the jobs pass again.
  - **Feature flags** decouple merge from release (trunk-based development): unfinished capabilities are flagged,
    on in alpha, off in beta/stable until their change is archived. `FeatureFlags` port, OpenFeature-compatible
    adapter; flags reach devices through sync, are enforced server-side, and expire (capability `feature-flags`).
- **References adopted:**

  | Reference | What we take |
  |-----------|--------------|
  | Semantic Versioning 2.0, Conventional Commits 1.0 | version semantics, pre-release identifiers, commit grammar |
  | Rust and Firefox/Chrome release trains | fixed cadence, channels nightly/beta/stable, features ride the next train instead of delaying it |
  | Trunk-based development + feature toggles (M. Fowler), OpenFeature | short-lived branches, unfinished work behind flags |
  | Kubernetes release cycle | freeze at the train cut, release-blocker label, release manager role |
  | Google Play tracks / TestFlight, staged rollouts | channel ↔ store track mapping, progressive rollout for store apps |
  | Google SRE error budgets | later: block stable promotion when the production error budget is exhausted |
  | DORA metrics | measure deployment frequency, lead time, change failure rate, time to restore |
  | SLSA, Sigstore, OpenSSF Scorecard | provenance, keyless signing, supply-chain posture |
  | Keep a Changelog | human-readable release notes grouped by type and capability |

- **Alternatives considered:** release on every green main straight to stable (no soak time for a business app);
  release-please (one release PR per release; good, but channels and promotion by digest are less natural);
  GitFlow with long-lived develop/release branches (heavier, more merges).
- **Consequences:** three protected branches; promotion workflows need a narrowly scoped bypass to fast-forward
  `beta` and `stable`; cadence is configurable.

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
- **Finding:** cloud agent sessions currently act on GitHub with the owner's credentials, which have **admin**
  rights on the repository. Server-side consequences:
  - Rulesets for checks (PR required, required status checks, no force push, no deletion) are configured with
    **no bypass actors at all**, so nothing red can reach `main`, `beta` or `stable`, whoever merges.
  - A required approving review is impossible while PRs are authored with the owner's identity (authors cannot
    approve their own PRs). Options: (a) a dedicated bot account or GitHub App with write (not admin) permission
    for agent sessions, so the owner reviews and approves; (b) keep the owner identity, require checks without
    approvals, and rely on the agent guard (merge commands blocked) plus the audit trail ("merged by" is visible).
    **Decided: (a).** Cloud sessions act with the GitHub account connected to the owner's Claude account, so the
    agent identity is a dedicated GitHub account connected there, added to the repository as a collaborator with
    write permission; the owner keeps their own account for reviews, approvals and merges.
- **Code ownership:** rulesets require code-owner review, dismiss stale approvals on new pushes and require
  approval of the most recent push. Agents are never code owners. Owned areas (initially all owned by the
  repository owner; finer owners as the team grows):

  | Area | Paths (indicative) |
  |------|--------------------|
  | Rules, agent configuration, pipelines | protected paths of the agent guard, `openspec/config.yaml` |
  | Database migrations | `apps/api/**/migrations/**` |
  | Identity and authorization | `packages/domain/authz/**`, `apps/api/src/modules/{org,authz}/**`, `apps/api/src/adapters/out/identity/**` |
  | Email delivery and templates | `apps/api/src/modules/notifications/**`, `apps/api/src/adapters/out/mail/**` |
  | Release configuration | release and versioning configuration files |
  | License and legal | `LICENSE`, `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md` |
  | Everything else | `*` (the owner, as the human gate G3) |

  Note: push rulesets that reject changes to file paths outright are not available for public repositories on the
  free plan; code-owner review is the mechanism.
- **Consequences:** changing a rule is a deliberate, human-reviewed PR.

### D9 — Public repository hygiene
- **Decision:** fictional data only in code, specs, tests and seeds; gitleaks on L0/L1; a sensitive-terms
  denylist kept **outside** the repository (local file in `.git/info/`, CI secret) checked on L0 and L1;
  commits authored with a no-reply identity.

### D10 — GitHub as the single platform (open source)
- **Decision:** GitHub Actions (CI/CD), Issues and sub-issues, Projects, Releases, Packages (GHCR), Pages
  (PR previews and reports), code scanning (CodeQL), secret scanning with push protection, Dependabot alerts,
  Renovate for update PRs, OpenSSF Scorecard.
- **Cost:** for a public repository the standard GitHub-hosted runners, code scanning, secret scanning, Projects,
  Pages and public packages are free; limits that matter are concurrency (about 20 concurrent jobs on the free
  plan), job duration (6 h), cache size (10 GB). Larger runners are paid and not needed. Costs outside GitHub:
  production hosting, email provider, domain, AI agent usage.
- **License: AGPL-3.0-only** (decided), with the owner as sole copyright holder so that a commercial or dual
  license remains possible for future versions. Consequences: every deployment must offer users the source of the
  running version (capability `source-availability` in `add-platform-core`); runtime dependencies must be
  AGPL-compatible (license allowlist in L1), copyleft libraries included by choice (no stricter constraint for now;
  a future commercial license would require replacing in-process copyleft dependencies); Zitadel (AGPL) is
  unaffected as a separate service.
- **Contributor terms: CLA** (decided). External PRs need a signed CLA, checked by CLA Assistant as a required
  status check; agent commits come from the owner-operated agent account and need no CLA.
  To verify with a lawyer before any commercial use: copyright status of agent-generated code, and ownership of
  code written in an employment context.
- **Open-source hygiene:** `LICENSE`, `CONTRIBUTING.md` (CLA),
  `SECURITY.md` (private vulnerability reporting), `CODE_OF_CONDUCT.md` (Contributor Covenant 2.1);
  workflows triggered by `pull_request` only (never `pull_request_target` with PR code), minimal `permissions`,
  actions pinned by commit SHA; secrets (e.g. the sensitive-terms denylist) are unavailable to fork PRs, which
  therefore require maintainer review before merge.
- **Alternatives considered:** GitLab (equivalent capabilities; the repository and community are on GitHub).

### D11 — Work tracking mirrors OpenSpec
- **Decision:** OpenSpec stays the source of truth. A workflow syncs each change to an epic issue and its tasks to
  sub-issues (REST API, `GITHUB_TOKEN`), closes them as tasks are checked, posts scenario progress after L2 and
  closes the epic on archive. Repository issues only (decided): no project board. Release trains are milestones.
  Labels: `epic`, `task`, `capability:<name>`, `status:proposed`, `release-blocker`, `released:<channel>`.
- **Alternatives considered:** issues as the source of truth (agents would need two places to update);
  external trackers (Linear, Jira: another tool, not public).

### D12 — Development entirely from a phone
- **Decision:**
  - Agents work in cloud sessions; the cloud environment's setup script installs dependencies so every new
    session is ready (`mobile-development-workflow`).
  - Humans approve specs and code by reviewing and merging PRs in the GitHub app or mobile browser.
  - Every client PR gets a **static preview** on GitHub Pages (`/pr-<number>/`): a dedicated composition root wires
    in-memory adapters and fictional seed data, so the full app runs in the phone browser without a backend —
    a direct benefit of the hexagonal architecture. Full-stack previews can come later.
  - One sticky PR comment with check results, report links (Pages) and phone/desktop screenshots from Playwright.
  - Agents subscribe to their PR's activity and fix failing checks; they never merge.
  - Governance changes need an unlocked session: a separate cloud environment whose variables include the unlock
    flag, used only by a human for rule changes (creating or editing it requires the owner's approval).
- **Consequences:** previews contain fictional data only (Pages sites are public).

### D13 — Direction for agents: golden path
- **Decision:** generators (e.g. Plop or Nx-style local generators, behind no runtime dependency) for module, use case,
  port + in-memory adapter + contract suite, adapter, screen with all states, acceptance steps; a **reference module**
  implementing every block; a short `AGENTS.md` per package/module (purpose, allowed dependencies, conventions);
  agent skills for repeatable tasks ("add a port", "add a screen", "add a migration"); generated catalogues (ports,
  permission matrix, message keys, feature flags) with a drift check.
- **Rationale:** rules say what is forbidden; generators and examples show the one right way, so agent output is
  uniform and reviews are fast.
- **Alternatives considered:** documentation only (agents drift); a framework imposing structure (couples the domain).

### D14 — Coding and security rules as executable checks
- **Decision:** ESLint `strict-type-checked` plus custom rules: no ambient time/randomness/env in domain and
  application; money/date/id branded types; typed results instead of thrown business errors; no unjustified casts;
  design tokens only; accessibility (jsx-a11y). ArchUnitTS checks: every use case declares a permission and is reached
  through the policy; every inbound adapter validates with contracts; every module has agent guidance. Telemetry
  redaction driven by data classification. A "Threat review" section is mandatory in the design of changes touching
  authentication, authorization, personal data, files or external delivery.
- **Alternatives considered:** code review checklists (not enforceable with agents at scale).

### D15 — Observability behind ports
- **Decision:** `Telemetry` port (logs, traces, metrics) with an OpenTelemetry adapter; correlation id generated on the
  device per command and propagated through sync; liveness/readiness endpoints; client error reports queued offline.
- **Alternatives considered:** vendor SDKs directly (lock-in, violates R7).

### D16 — UI consistency and visual review
- **Decision:** a design system package (tokens + accessible components); a component catalogue (Storybook) where every
  screen has loading/empty/error/offline/populated stories on phone and desktop; visual regression against the target
  branch with human acceptance of differences in the PR (screenshots in the summary comment); axe audits on every story.
- **Alternatives considered:** e2e screenshots only (slower, less coverage of states).

### D17 — Supply chain
- **Decision:** pnpm `minimumReleaseAge` (7 days, security fixes excepted by a code owner), install scripts only for an
  allowlist (`onlyBuiltDependencies`), dependency health report in the PR (license, last release, advisories, OpenSSF
  score), signed commits required on protected branches (the agent account signs with its own key).

### D18 — Controls on agents beyond the local guard
- **Decision:**
  - External content is untrusted: agent workflows start only on maintainer actions; issue and PR text from
    non-maintainers never becomes an instruction.
  - Independent AI review (a reviewer agent that did not author the PR) as an advisory check before human review.
  - Test integrity: no skipped/focused tests, test count ratchet, PRs changing existing assertions together with
    production code labelled `assertions-changed` and routed to a code owner.
  - PR size (≤ 400 changed lines excluding generated files) and scope (paths related to the referenced task).
  - Monthly agent effectiveness report (CI failures before green, review rounds, reverts).
  - The local guard is kept **minimal** (D19).
- **Consequences:** more automation to maintain; in exchange, review effort concentrates on decisions, not hygiene.

### D19 — Minimal local guard, guarantees on the server
- **Context:** the guard evolved into a shell lexer plus a per-purpose command allowlist with GitHub API, interpreter
  and package-manager analysis (~600 lines, 50+ tests). In practice it produced 7 false positives that blocked
  legitimate work, and one bug that blocked every commit of every agent. It still cannot stop a script written to an
  unprotected file and then executed, or paths built from variables: a local check of command text is not a
  security boundary.
- **Decision:** the local guard only prevents accidents and well-meant shortcuts:
  - file tools (Write/Edit) cannot write protected paths (including `.git/config` and `.git/hooks/**`);
  - shell redirections and a fixed list of file-changing commands (`rm`, `mv`, `cp`, `tee`, `sed -i`, `dd`, `ln`,
    `install`, `truncate`, `chmod`, `git checkout|restore -- <path>`) cannot target protected paths; the existing shell
    lexer is kept to find command words and redirection targets precisely;
  - the sensitive-terms check on written content and commands (AG-010) is unchanged;
  - a fixed denylist:
    - skipping or disabling hooks: `--no-verify`, `commit -n`, `core.hooksPath` (also via `git -c` or `git config`),
      `LEFTHOOK=0|false`, `LEFTHOOK_SKIP`, `LEFTHOOK_EXCLUDE`, `HUSKY=0`, `lefthook uninstall`;
    - setting the governance unlock variable (agents cannot unlock themselves);
    - force push, pushes without an explicit destination, pushes to `main`, `beta`, `stable`;
    - `gh pr merge|review`; `gh ruleset`, `gh secret`, `gh variable`, `gh repo edit|delete|rename|archive`, `gh auth`
      other than `status`;
    - non-GET REST calls on merges, reviews, repository settings, branch protection, rulesets, environments, hooks,
      actions permissions, secrets, collaborators; GraphQL mutations that merge, review or change protections;
    - any HTTP client (`curl`, `wget`, …) sending credentials or `gh auth token` output to the GitHub API.
    These GitHub entries are kept while agents act with admin credentials (task 2.4), because the server cannot stop
    an admin from removing its own protections;
  - the stop hook running `pnpm check`;
  - everything else is allowed. The per-purpose command allowlist, interpreter code scanning and package-manager
    semantics are removed (root `package.json` stays protected as a path and by code owners).
- **Guarantees** come from the server: required status checks without bypass, CI evaluating rules from the target
  branch (task 3.4), code-owner review of protected paths with agents acting through their own write-only account
  (task 2.4). Changes made by any indirect route still appear in the pull request diff.
- **Alternatives considered:** keep extending the allowlist (endless chase, rising false positives); remove the local
  guard entirely (loses cheap protection against accidents, and against admin-credential misuse until the bot exists).
- **Consequences:** fewer false positives and less code to maintain; residual local bypasses are accepted and
  documented; priority moves to tasks 2.3, 2.4 and 3.4.

## Risks / Trade-offs
- Heavy gates slow the first features → mitigated by starting small and caching.
- Local hook heuristics on shell commands can be bypassed by a determined process → accepted by design (D19); CI and platform rules are authoritative.
- OpenSpec is young and moves fast → pinned version, upgrades via reviewed PRs.

## Open Questions
- Contact for Code of Conduct reports (a dedicated address, not a personal one) — postponed, required before
  accepting external contributions.
- CLA text — to prepare (e.g. based on a standard individual CLA) before accepting external contributions.
- The repository has no `main` branch yet; the agent guard rightly blocks agents from creating it:
  the owner creates `main` from the working branch and makes it the default.
- Decided: AGPL-3.0-only; train every 2 weeks with 7 days on beta, gated by nightly checks; dedicated agent
  account; repository issues and milestones for tracking.
- Production hosting (EU region) — to decide before the first stable release.
