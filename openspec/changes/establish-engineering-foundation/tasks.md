# Tasks

## 1. Acceptance tests first
- [ ] 1.1 Build the scenario → Gherkin generator and the Cucumber / Playwright runners (`spec-driven-acceptance`)
- [ ] 1.2 Write failing acceptance tests for every scenario of this change

## 2. Governance (first, so everything after is guarded)
- [x] 2.1 Agent guard hooks and stop hook, with tests
- [ ] 2.2 lefthook (format, lint, typecheck, arch, unit, gitleaks, commitlint, sensitive terms)
- [ ] 2.3 CODEOWNERS and protected-paths list; branch protection applied by a human
- [ ] 2.4 CI job reading rules and thresholds from the target branch; ratchet check

## 3. Skeleton
- [ ] 3.1 pnpm workspaces, TypeScript base config, `pnpm check`
- [ ] 3.2 `packages/kernel`, `packages/domain`, `packages/contracts`, `packages/contract-tests`
- [ ] 3.3 `apps/api` with composition root, health endpoint, Fastify adapter
- [ ] 3.4 `apps/web` mobile-first PWA shell with composition root
- [ ] 3.5 Docker Compose: Postgres, Zitadel, Mailpit, MinIO

## 4. Architecture rules
- [ ] 4.1 dependency-cruiser rules R1–R7, R9, R10
- [ ] 4.2 ArchUnitTS tests R8, R11; ESLint rule R12

## 5. Pipelines
- [ ] 5.1 L1 workflow
- [ ] 5.2 L2 workflow
- [ ] 5.3 L3 workflow, Renovate

## 6. Release
- [ ] 6.1 semantic-release, image build, signing, SBOM, provenance
- [ ] 6.2 Protected production environment

## 7. Close
- [ ] 7.1 All scenarios green in CI
- [ ] 7.2 Archive the change
