# Spec Delta

## Purpose

Defines which checks run at each pipeline level and which thresholds block a merge or a release.

## ADDED Requirements

### Requirement: Local and agent checks (L0)
Before every commit the local hooks SHALL run formatting, lint of changed files, typecheck, architecture checks, unit tests of touched modules, spec validation, secret scanning, commit message lint and the sensitive-terms check.

#### Scenario: QG-001 Commit with a type error is rejected
- **GIVEN** a staged file with a type error
- **WHEN** the developer or agent commits
- **THEN** the commit is rejected with the typecheck output
- **TAGS** @app

### Requirement: Pull request checks (L1)
Every push to a branch with an open pull request SHALL run the full L1 suite and SHALL block merging on any failure.

#### Scenario: QG-002 L1 suite composition
- **GIVEN** a pull request
- **WHEN** a commit is pushed to its branch
- **THEN** these checks run and are required: format, lint, typecheck, architecture, unit, integration, contract, acceptance (@app and touched @ui on phone and desktop, online and offline), incremental mutation, i18n, SAST, dependency vulnerabilities, secrets, licenses, migration drift and lint, API and sync compatibility, duplication, complexity, bundle budget, PR title format, ratchet
- **TAGS** @app

#### Scenario: QG-003 Mutation score below threshold blocks the merge
- **GIVEN** the changed files reach a mutation score of 72%
- **AND** the threshold is 80%
- **WHEN** the L1 mutation check completes
- **THEN** the check fails reporting the surviving mutants
- **TAGS** @app

#### Scenario: QG-004 Coverage below threshold blocks the merge
- **GIVEN** domain and application coverage of 86%
- **AND** the threshold is 90%
- **WHEN** the L1 coverage check completes
- **THEN** the check fails
- **TAGS** @app

#### Scenario: QG-005 Breaking API change without major intent blocks the merge
- **GIVEN** a pull request that removes a response field from a public endpoint
- **AND** its title has no breaking-change marker
- **WHEN** the API compatibility check runs
- **THEN** the check fails naming the removed field
- **TAGS** @app

#### Scenario: QG-006 Dangerous migration blocks the merge
- **GIVEN** a migration that adds a NOT NULL column without a default to an existing table
- **WHEN** the migration lint runs
- **THEN** the check fails with the lint rule identifier
- **TAGS** @app

#### Scenario: QG-007 Vulnerable dependency blocks the merge
- **GIVEN** a production dependency with a known high-severity vulnerability
- **WHEN** the dependency scan runs
- **THEN** the check fails naming the advisory
- **TAGS** @app

### Requirement: AGPL-compatible dependencies
Every runtime dependency SHALL have a license compatible with AGPL-3.0-only, from an explicit allowlist.

#### Scenario: QG-011 Incompatible license blocks the merge
- **GIVEN** a pull request adds a runtime dependency licensed "GPL-2.0-only"
- **WHEN** the license check runs
- **THEN** the check fails naming the dependency and its license
- **TAGS** @app

### Requirement: Main branch checks (L2)
Every merge to main SHALL run L1 at full scope plus full mutation testing, full end-to-end acceptance in every shipped locale and a pseudo-locale, accessibility, mobile performance budgets, container image scan, SBOM generation, dynamic security scanning, load smoke and migration upgrade tests.

#### Scenario: QG-008 Full mutation thresholds
- **GIVEN** a merge to main
- **WHEN** the full mutation run completes with 78% overall
- **THEN** the L2 pipeline fails because the overall threshold is 80%
- **AND** no release is produced
- **TAGS** @app

#### Scenario: QG-009 Accessibility violation blocks the release
- **GIVEN** a screen with a form field without an accessible label
- **WHEN** the L2 accessibility check runs
- **THEN** the pipeline fails naming the screen and the violated rule
- **TAGS** @app

### Requirement: Thresholds only go up
Quality thresholds SHALL NOT decrease through a pull request.

#### Scenario: QG-010 Lowering a threshold is rejected
- **GIVEN** the target branch requires a mutation score of 80%
- **AND** a pull request lowers it to 70%
- **WHEN** the ratchet check runs
- **THEN** the check fails
- **AND** the pipeline uses 80% for every other check
- **TAGS** @app
