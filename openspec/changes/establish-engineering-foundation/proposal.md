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
- Automated semantic-versioned release on every fully green main pipeline; deploy stays a human decision.
- Governance: protected rule files, agent hooks, base-branch rules in CI, code owners, ratcheting thresholds,
  sensitive-data checks for a public repository.

## Capabilities

### New Capabilities
- `architecture-boundaries`: dependency and structure rules of the hexagonal architecture, enforced in the build.
- `spec-driven-acceptance`: specs as the source of truth and their scenarios as executable acceptance tests.
- `quality-gates`: the checks each pipeline level runs and the thresholds that block a merge or release.
- `release-management`: how versions, release notes and artifacts are produced from main.
- `agent-governance`: what agents must run, what they cannot change, and how humans keep control.

### Modified Capabilities
None.

## Impact
- New repository structure, root tooling, CI workflows, branch protection settings (applied by a human).
- No product behaviour yet.

## Out of scope
Product features (see `add-platform-core`, `add-travel-expense-report`), production hosting choices.

## Dependencies
None. Every other change depends on this one.
