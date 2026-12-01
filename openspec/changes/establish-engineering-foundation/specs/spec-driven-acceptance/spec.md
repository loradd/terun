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

### Requirement: Every scenario is parsed
Every generated scenario SHALL be accepted by the acceptance runner on every run, whether or not its behaviour is implemented.

#### Scenario: SA-008 Unparseable feature fails the build
- **GIVEN** a generated feature containing a line the runner cannot parse
- **WHEN** the acceptance tests run
- **THEN** the run fails naming the feature
- **TAGS** @app

### Requirement: Implemented scenarios are executed strictly
Every scenario listed as implemented SHALL be executed at each level it is tagged with, and an unbound step SHALL fail the build. A scenario SHALL be listed only when all its tagged levels pass; scenarios not listed are parsed but not executed.

#### Scenario: SA-009 Scenario not yet implemented is parsed but not executed
- **GIVEN** scenario "ER-001" is not listed as implemented
- **WHEN** the acceptance tests run
- **THEN** "ER-001" is parsed
- **AND** "ER-001" is not executed
- **TAGS** @app

#### Scenario: SA-010 Unknown or malformed implemented id fails the build
- **GIVEN** the implemented list contains "ZZ-999", which no scenario uses, and the malformed entry "er-1"
- **WHEN** the acceptance tests run
- **THEN** the run fails naming "ZZ-999" and "er-1"
- **TAGS** @app

#### Scenario: SA-004 Scenario without step definitions fails the build
- **GIVEN** a scenario listed as implemented
- **AND** its step "the report status is \"submitted\"" has no step definition
- **WHEN** the acceptance tests run
- **THEN** the run fails reporting the undefined step and the scenario identifier
- **TAGS** @app

#### Scenario: SA-005 UI scenario runs on phone and desktop
- **GIVEN** a scenario tagged "@ui" and listed as implemented
- **WHEN** the acceptance tests run
- **THEN** the scenario is executed on a phone viewport
- **AND** the scenario is executed on a desktop viewport
- **TAGS** @app

#### Scenario: SA-006 Offline scenario runs without network
- **GIVEN** a scenario tagged "@ui" and "@offline" and listed as implemented
- **WHEN** the acceptance tests run
- **THEN** the scenario is also executed with the network disabled until its last WHEN step
- **TAGS** @app

### Requirement: The implemented list only grows
An id SHALL NOT be removed from the implemented list, except when the same pull request modifies or removes that scenario's text, or renames its requirement, in a change; a modified scenario SHALL be listed again once its new behaviour passes.

#### Scenario: SA-011 Removing an implemented id fails the ratchet
- **GIVEN** "ER-008" is listed as implemented on the target branch
- **AND** a pull request removes "ER-008" from the list without changing its requirement
- **WHEN** the ratchet check runs
- **THEN** the check fails naming "ER-008"
- **TAGS** @app

#### Scenario: SA-012 Removal allowed with a modified scenario
- **GIVEN** "ER-008" is listed as implemented on the target branch
- **AND** a pull request modifies the steps of scenario "ER-008" in a change and removes "ER-008" from the list
- **WHEN** the ratchet check runs
- **THEN** the check passes
- **TAGS** @app

### Requirement: A change is archived only when its scenarios pass
A change SHALL be archived only after every scenario it adds or modifies is listed as implemented and has passed in the main pipeline.

#### Scenario: SA-013 Archiving with a scenario not yet implemented is refused
- **GIVEN** a change with a scenario that is not listed as implemented
- **WHEN** the archive check runs on the pull request that archives it
- **THEN** the check fails naming the scenario
- **TAGS** @app

#### Scenario: SA-007 Archiving with a failing scenario is refused
- **GIVEN** a change with one failing scenario on the last main pipeline
- **WHEN** the archive check runs on the PR that archives it
- **THEN** the check fails naming the failing scenario
- **TAGS** @app
