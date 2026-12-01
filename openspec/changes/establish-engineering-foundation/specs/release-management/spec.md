# Spec Delta

## Purpose

Produces semantic-versioned releases from Conventional Commits and moves them through alpha, beta and stable channels on a release train, while keeping production a human decision.

## ADDED Requirements

### Requirement: Conventional commits are linted
Commit messages and pull request titles SHALL follow Conventional Commits; the scope, when present, SHALL be a capability name or one of the technical scopes "ci", "deps", "governance", "release", "docs", "repo".

#### Scenario: RM-001 Invalid PR title blocks the merge
- **GIVEN** a pull request titled "Updated stuff"
- **WHEN** L1 runs
- **THEN** the title check fails with an example of a valid title
- **TAGS** @app

#### Scenario: RM-002 Unknown scope is rejected
- **GIVEN** no capability named "invoices" exists
- **WHEN** a commit "feat(invoices): add export" is linted
- **THEN** the lint fails listing the allowed scopes
- **TAGS** @app

#### Scenario: RM-003 Capability scope is accepted
- **GIVEN** capability "expense-reports" exists
- **WHEN** a commit "fix(expense-reports): round totals per line" is linted
- **THEN** the lint passes
- **TAGS** @app

### Requirement: Alpha release on every green main
When every L2 check passes on main, the pipeline SHALL publish an alpha pre-release whose version is computed from the commits since the last release, and SHALL deploy it to the alpha environment.

#### Scenario: RM-004 Feature produces the next minor alpha
- **GIVEN** the last stable release is "v0.3.2"
- **AND** main received "feat(expense-reports): add categories" and "fix(business-trips): validate dates"
- **WHEN** L2 completes successfully
- **THEN** pre-release "v0.4.0-alpha.1" is published on the "alpha" channel
- **AND** its notes list the feature under "Features" and the fix under "Bug Fixes" with links to the pull requests
- **TAGS** @app

#### Scenario: RM-005 Housekeeping commits produce no release
- **GIVEN** main received only "docs:" and "chore:" commits since "v0.4.0-alpha.1"
- **WHEN** L2 completes successfully
- **THEN** no release is published
- **TAGS** @app

#### Scenario: RM-006 Failed deep check produces no release
- **GIVEN** main received "feat(expense-reports): add mileage"
- **WHEN** the L2 dynamic security scan fails
- **THEN** no release is published
- **TAGS** @app

### Requirement: Nightly checks gate promotions
A commit SHALL be eligible for beta or stable only if both L2 and the nightly L3 suite passed on that exact commit; a failing nightly run SHALL open an issue labelled "release-blocker".

#### Scenario: RM-014 Commit without a green nightly is not a candidate
- **GIVEN** commit "c2" passed L2 but its nightly L3 run failed the full DAST scan
- **AND** commit "c1" passed both L2 and L3
- **WHEN** the train cut runs
- **THEN** "c1" is proposed as the beta candidate
- **TAGS** @app

#### Scenario: RM-015 Failing nightly opens a release blocker
- **WHEN** the nightly L3 run fails on main
- **THEN** an issue labelled "release-blocker" is opened with the failing jobs and the commit
- **AND** it is closed automatically when a later nightly run passes the same jobs
- **TAGS** @app

### Requirement: Release train to beta
On the train schedule, the latest eligible main commit SHALL be proposed for promotion to the beta channel; the promotion SHALL happen only after a human approves it.

#### Scenario: RM-007 Train cut promotes the latest eligible alpha
- **GIVEN** the train is scheduled every second Monday
- **AND** the latest main commit that passed L2 and L3 is released as "v0.4.0-alpha.3"
- **WHEN** the train cut runs and a release manager approves it
- **THEN** pre-release "v0.4.0-beta.1" is published from the same commit
- **AND** the beta environment runs the same image digest as "v0.4.0-alpha.3"
- **TAGS** @app

#### Scenario: RM-008 No green commit, no train
- **GIVEN** the last 3 main commits failed L2
- **WHEN** the train cut runs
- **THEN** no promotion is proposed
- **AND** the train issue reports the failing pipelines
- **TAGS** @app

### Requirement: Stable release
A beta SHALL be promoted to stable only after the soak period, with no open issue labelled "release-blocker" for it, and with human approval; production deployment SHALL require its own human approval.

#### Scenario: RM-009 Promote beta to stable
- **GIVEN** "v0.4.0-beta.2" has been on beta for 7 days without release blockers
- **AND** every nightly L3 run on its commit during those 7 days passed
- **WHEN** a release manager approves the promotion
- **THEN** release "v0.4.0" is published from the same commit with the same image digest
- **AND** the production deploy waits for approval by a production approver
- **TAGS** @app

#### Scenario: RM-010 Release blocker stops the promotion
- **GIVEN** an open issue labelled "release-blocker" references "v0.4.0-beta.2"
- **WHEN** the promotion is requested
- **THEN** the promotion is refused naming the blocking issue
- **TAGS** @app

### Requirement: Hotfixes
A fix for a released channel SHALL first be merged to main and then cherry-picked to the channel through a pull request, producing a patch release on that channel.

#### Scenario: RM-011 Hotfix on stable
- **GIVEN** stable is "v0.4.0" and main has "fix(expense-reports): correct rounding"
- **WHEN** the fix is cherry-picked to stable through an approved pull request with green checks
- **THEN** release "v0.4.1" is published on the stable channel
- **TAGS** @app

### Requirement: Verifiable, promoted artifacts
Each commit on main SHALL be built once; channels SHALL promote the same image by digest, signed, with SBOM and provenance; releases SHALL NOT create commits on main.

#### Scenario: RM-012 Same artifact across channels
- **GIVEN** "v0.4.0-alpha.3", "v0.4.0-beta.1" and "v0.4.0" come from the same commit
- **THEN** their images have the same digest with a valid signature, SBOM and provenance
- **AND** main has no commit created by any release
- **TAGS** @app

### Requirement: Released work is announced on its issues
Issues and pull requests included in a release SHALL receive a comment and a label naming the release and channel.

#### Scenario: RM-013 Issue labelled when released
- **GIVEN** task issue "#42" was closed by a pull request included in "v0.4.0-beta.1"
- **WHEN** the release is published
- **THEN** "#42" has a comment linking "v0.4.0-beta.1" and the label "released:beta"
- **TAGS** @app
