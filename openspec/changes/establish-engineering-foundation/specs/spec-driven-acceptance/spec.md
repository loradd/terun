# Spec Delta

## Purpose

Makes the OpenSpec specifications the single source of truth for behaviour and turns every scenario into an executable acceptance test.

## ADDED Requirements

### Requirement: Specs are validated strictly
Every spec and change SHALL pass strict OpenSpec validation in L0, L1 and L2.

#### Scenario: SA-001 Scenario without outcome fails validation
- **GIVEN** a change whose scenario has a WHEN step and no THEN step
- **WHEN** spec validation runs in strict mode
- **THEN** validation fails naming the scenario
- **TAGS** @app

### Requirement: Scenarios carry a stable identifier and test levels
Every scenario SHALL start with a unique stable identifier and end with a TAGS step listing at least one known test level.

#### Scenario: SA-002 Duplicate scenario identifier fails the build
- **GIVEN** two scenarios in the same capability titled "ER-001"
- **WHEN** the acceptance generator runs
- **THEN** generation fails naming both scenarios
- **TAGS** @app

#### Scenario: SA-003 Unknown tag fails the build
- **GIVEN** a scenario tagged "@smoke"
- **WHEN** the acceptance generator runs
- **THEN** generation fails listing the allowed tags
- **TAGS** @app

### Requirement: Every scenario is executed
Every scenario SHALL be executed as an acceptance test at each level it is tagged with; an unbound step SHALL fail the build.

#### Scenario: SA-004 Scenario without step definitions fails the build
- **GIVEN** a scenario whose step "the report status is \"submitted\"" has no step definition
- **WHEN** the acceptance tests run
- **THEN** the run fails reporting the undefined step and the scenario identifier
- **TAGS** @app

#### Scenario: SA-005 UI scenario runs on phone and desktop
- **GIVEN** a scenario tagged "@ui"
- **WHEN** the acceptance tests run
- **THEN** the scenario is executed on a phone viewport
- **AND** the scenario is executed on a desktop viewport
- **TAGS** @app

#### Scenario: SA-006 Offline scenario runs without network
- **GIVEN** a scenario tagged "@ui" and "@offline"
- **WHEN** the acceptance tests run
- **THEN** the scenario is also executed with the network disabled until its last WHEN step
- **TAGS** @app

### Requirement: A change is archived only when its scenarios pass
A change SHALL be archived only after every scenario it adds or modifies has passed in the main pipeline.

#### Scenario: SA-007 Archiving with a failing scenario is refused
- **GIVEN** a change with one failing scenario on the last main pipeline
- **WHEN** the archive check runs on the PR that archives it
- **THEN** the check fails naming the failing scenario
- **TAGS** @app
