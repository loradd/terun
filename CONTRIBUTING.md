# Contributing to Terun

Thank you for your interest! Terun is licensed under the [GNU AGPL-3.0-only](LICENSE).

## How work happens here

Terun is developed **spec first**, largely by AI agents under human review. Please read:

- [docs/process.md](docs/process.md) — the workflow, pipelines and Definition of Done
- [docs/architecture.md](docs/architecture.md) — hexagonal architecture and its rules
- [CLAUDE.md](CLAUDE.md) — rules that apply to every AI agent (and are good advice for humans)

In short:

1. **Behaviour changes start with an OpenSpec change** under `openspec/changes/<id>/`: proposal, specs with
   GIVEN/WHEN/THEN scenarios, design decisions, tasks. Open it as its own pull request; it is approved when merged.
2. **Implementation follows ATDD**: acceptance tests are generated from the scenarios and must fail first.
3. **Small pull requests** (< 400 changed lines excluding generated code), squash-merged, with a
   [Conventional Commits](https://www.conventionalcommits.org/) title whose scope is a capability name,
   e.g. `feat(expense-reports): add mileage expenses`. Implementation PRs close their task issue (`Closes #N`).
4. **All checks must pass**; thresholds never go down. Changes to owned areas need a code owner's approval.

## Ground rules

- Everything in the repository is written in **English**; user-facing text goes through message keys.
- The repository is **public**: use fictional data only (`E1`, `M1`, `example.test`). Never commit real names,
  emails, customers, suppliers, rates or internal documents.
- Every feature must work on a phone and offline.

## Sign-off

By contributing you agree that your contribution is licensed under AGPL-3.0-only. Sign off your commits
(`git commit -s`) to certify the [Developer Certificate of Origin](https://developercertificate.org/).
<!-- The contributor terms (DCO vs CLA) are an open question in the engineering foundation change. -->

## Reporting issues

- Bugs and ideas: GitHub issues.
- Security vulnerabilities: see [SECURITY.md](SECURITY.md) — never in a public issue.
- Conduct: see [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).
