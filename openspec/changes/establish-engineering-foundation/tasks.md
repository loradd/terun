# Tasks

## 1. Acceptance tests first
- [ ] 1.1 Build the scenario → Gherkin generator and the Cucumber / Playwright runners (`spec-driven-acceptance`)
- [ ] 1.2 Write failing acceptance tests for every scenario of this change

## 2. Repository and platform (human steps marked [human])
- [ ] 2.1 [human] Choose the license; add `LICENSE`, `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`
- [ ] 2.2 [human] Create `main` from the approved state and make it the default branch
- [ ] 2.3 [human] Rulesets without bypass on `main`, `beta`, `stable`; code-owner review; squash only
- [ ] 2.4 [human] Decide the agent identity on GitHub (dedicated bot recommended)
- [ ] 2.5 [human] Enable secret scanning push protection, Dependabot alerts, private vulnerability reporting
- [ ] 2.6 [human] Create the project board and enable its auto-add workflow
- [ ] 2.7 [human] Create the unlocked cloud environment for governance sessions; add the CI secret for sensitive terms

## 3. Governance (first, so everything after is guarded)
- [x] 3.1 Agent guard hooks and stop hook, with tests
- [ ] 3.2 Guard: ignore protected-path tokens inside heredoc content written to unprotected paths (false positive found)
- [ ] 3.3 lefthook (format, lint, typecheck, arch, unit, gitleaks, commitlint, sensitive terms)
- [ ] 3.4 CI job reading rules and thresholds from the target branch; ratchet check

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

## 8. Work tracking
- [ ] 8.1 Sync workflow: changes → epics and task sub-issues, idempotent; proposed changes as draft epics
- [ ] 8.2 Task check → issue close; scenario progress on epics; epic close on archive
- [ ] 8.3 PR check: implementation PRs reference a task issue

## 9. Close
- [ ] 9.1 All scenarios green in CI
- [ ] 9.2 Archive the change
