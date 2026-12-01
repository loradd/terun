# Tasks

## 1. Acceptance tests first
- [ ] 1.1 Build the scenario → Gherkin generator and the Cucumber / Playwright runners (`spec-driven-acceptance`)
- [ ] 1.2 Write failing acceptance tests for every scenario of this change
- [ ] 1.3 Archive check: a change can be archived only when all its scenarios are listed as implemented and green
      on main (SA-007, SA-013)

## 2. Repository and platform (human steps marked [human])
- [x] 2.1 License AGPL-3.0-only; `LICENSE`, `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`
- [ ] 2.2 [human] Create `main` from the working branch and make it the default branch
- [ ] 2.3 [human] Rulesets without bypass on `main`, `beta`, `stable`: PR required, squash only, required checks,
      code-owner review, dismiss stale approvals, approval of the most recent push, no force push, no deletion
- [ ] 2.4 [human] Create the agent GitHub account, add it as collaborator (write), connect it to the Claude account
- [ ] 2.5 [human] Enable secret scanning push protection, Dependabot alerts, private vulnerability reporting
- [ ] 2.6 [human] Extend CODEOWNERS with the owned areas of design D8
- [ ] 2.7 [human] Create the unlocked cloud environment for governance sessions; add the CI secret for sensitive terms
- [x] 2.8 Labels and draft epics for the proposed changes
- [ ] 2.9 [human] CLA text and CLA Assistant as a required check; Code of Conduct contact (before external contributions)

## 3. Governance (first, so everything after is guarded)
- [x] 3.1 Agent guard hooks and stop hook, with tests
- [x] 3.2 [human] Guard false positives found: protected-path words inside heredoc or argument text; `.github` inside
      `githubusercontent`; `-f` of a following `gh api` read as force push; sensitive scan not runnable by agents;
      reading `pulls/N/reviews` blocked as a review (the per-purpose allowlist built here is superseded by D19, task 3.5)
- [x] 3.3 lefthook (format, lint, typecheck, arch, unit, gitleaks, commitlint, sensitive terms)
- [ ] 3.4 CI job reading rules and thresholds from the target branch; ratchet check for thresholds and for
      `packages/acceptance/implemented.json` (SA-011, SA-012) (priority, design D19)
- [x] 3.5 [human-unlocked] Simplify the local guard to the minimal scope of design D19 (AG-019..AG-021, AG-023, and
      AG-001..AG-007, AG-010 unchanged): keep path protection, write commands, sensitive terms, the full D19 denylist,
      stop hook; remove the per-purpose allowlist, interpreter code scanning and package-manager semantics; keep the
      tests of what remains; update governance/README.md. Start only after task 2.3 (required checks active on main)

## 4. Skeleton
- [ ] 4.1 pnpm workspaces, TypeScript base config, `pnpm check`
- [ ] 4.2 `packages/kernel`, `packages/domain`, `packages/contracts`, `packages/contract-tests`
- [ ] 4.3 `apps/api` with composition root, health endpoint, Fastify adapter
- [ ] 4.4 `apps/web` mobile-first PWA shell with production and preview (in-memory) composition roots
- [ ] 4.5 Docker Compose: Postgres, Zitadel, Mailpit, MinIO
- [ ] 4.6 Cloud environment setup script so new sessions are ready

## 5. Architecture rules
- [ ] 5.1 dependency-cruiser rules R1–R7, R9, R10
- [ ] 5.2 ArchUnitTS tests R8, R11; ESLint rule R12

## 6. Pipelines (GitHub Actions, actions pinned by SHA)
- [ ] 6.1 L1 workflow with sticky PR summary comment and screenshots
- [ ] 6.2 PR preview on GitHub Pages (deploy and cleanup)
- [ ] 6.3 L2 workflow
- [ ] 6.4 L3 workflow, Renovate, OpenSSF Scorecard

## 7. Releases
- [ ] 7.1 commitlint with capability scopes; PR title check
- [ ] 7.2 semantic-release with alpha/beta/stable channels; image build once, promote by digest; signing, SBOM, provenance
- [ ] 7.3 Release train workflow (scheduled cut, train issue, approval gate), stable promotion with blocker check
- [ ] 7.4 Protected environments: alpha (auto), beta, production (human approval)
- [ ] 7.5 Nightly gate: eligibility from L2 + L3 on the same commit; release-blocker issue on nightly failure
- [ ] 7.6 Feature flags: port, OpenFeature-compatible adapter, sync to devices, server enforcement, expiry check

## 8. Work tracking
- [ ] 8.1 Sync workflow: changes → epics and task sub-issues, idempotent; proposed changes as draft epics
- [ ] 8.2 Task check → issue close; scenario progress on epics; epic close on archive
- [ ] 8.3 PR check: implementation PRs reference a task issue

## 9. Direction for agents
- [ ] 9.1 Generators for module, use case, port, adapter, screen, acceptance steps
- [ ] 9.2 Reference module implementing every building block
- [ ] 9.3 Per-package agent guidance and agent skills for repeatable tasks
- [ ] 9.4 Generated catalogues (ports, permissions, message keys, flags) with drift check

## 10. Code, security and UI rules
- [ ] 10.1 ESLint strict type-checked + custom domain rules (determinism, branded types, typed errors, casts)
- [ ] 10.2 Security architecture checks (declared permissions, policy, boundary validation, redaction)
- [ ] 10.3 Telemetry port with OpenTelemetry adapter; correlation ids; health and readiness
- [ ] 10.4 Design system, component catalogue with all screen states, visual regression, axe audits
- [ ] 10.5 Test integrity, PR size and scope, migration compatibility, SPDX headers and REUSE checks

## 11. Supply chain and agent controls
- [ ] 11.1 Minimum release age, install-script allowlist, dependency health report, signed commits
- [ ] 11.2 Maintainer-only agent triggers; independent AI review; monthly agent report

## 12. Close
- [ ] 12.1 All scenarios green in CI
- [ ] 12.2 Archive the change
