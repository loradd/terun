# Spec Delta

## Purpose

Produces a semantic-versioned release with aggregated release notes from every fully green main pipeline, while keeping production deploys a human decision.

## ADDED Requirements

### Requirement: Conventional pull request titles
Pull requests SHALL be squash-merged and their titles SHALL follow the Conventional Commits format.

#### Scenario: RM-001 Invalid PR title blocks the merge
- **GIVEN** a pull request titled "Updated stuff"
- **WHEN** L1 runs
- **THEN** the title check fails with an example of a valid title
- **TAGS** @app

### Requirement: Automatic release on green main
When every L2 check passes, the pipeline SHALL compute the next semantic version from the commits since the last release and publish it.

#### Scenario: RM-002 Feature bumps the minor version
- **GIVEN** the last release is "v0.3.2"
- **AND** main received commits "feat: add expense categories" and "fix: round mileage totals"
- **WHEN** L2 completes successfully
- **THEN** release "v0.4.0" is published
- **AND** its notes list the feature under "Features" and the fix under "Bug Fixes" with links to the pull requests
- **TAGS** @app

#### Scenario: RM-003 Breaking change bumps the major version after 1.0
- **GIVEN** the last release is "v1.2.0"
- **AND** main received "feat!: replace sync protocol v1"
- **WHEN** L2 completes successfully
- **THEN** release "v2.0.0" is published
- **TAGS** @app

#### Scenario: RM-004 Housekeeping commits produce no release
- **GIVEN** main received only "docs:" and "chore:" commits since "v0.4.0"
- **WHEN** L2 completes successfully
- **THEN** no release is published
- **TAGS** @app

#### Scenario: RM-005 Failed deep check produces no release
- **GIVEN** main received "feat: add leave requests"
- **WHEN** the L2 dynamic security scan fails
- **THEN** no release is published
- **TAGS** @app

### Requirement: Verifiable release artifacts
Each release SHALL publish a container image tagged with the version, signed, with an SBOM and a provenance attestation, without committing to main.

#### Scenario: RM-006 Release artifacts
- **GIVEN** release "v0.4.0" is published
- **THEN** an image tagged "0.4.0" exists with a valid signature
- **AND** an SBOM and a provenance attestation are attached
- **AND** main has no commit created by the release
- **TAGS** @app

### Requirement: Production deploy requires a human
Deploying a release to production SHALL require explicit approval by an authorized human.

#### Scenario: RM-007 Deploy waits for approval
- **GIVEN** release "v0.4.0" is published
- **WHEN** the production deploy job starts
- **THEN** it waits for approval from a production approver
- **TAGS** @app
