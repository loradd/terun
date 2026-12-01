# Spec Delta

## Purpose

Directs humans and agents toward one consistent way of building each kind of component, through generators, a reference module, area-specific guidance and generated documentation that cannot drift from the code.

## ADDED Requirements

### Requirement: Generators for every building block
The repository SHALL provide generators for module, use case, outbound port (with in-memory adapter and contract suite), adapter, screen and acceptance step file, producing code that passes all checks unchanged.

#### Scenario: GP-001 Generated port is complete and green
- **WHEN** a generator creates outbound port "ReceiptArchive" in module "expenses"
- **THEN** the port, an in-memory adapter, a contract suite and its registration in the composition root exist
- **AND** "pnpm check" passes without edits
- **TAGS** @app

#### Scenario: GP-002 Generated screen handles every state
- **WHEN** a generator creates screen "TripList"
- **THEN** the screen has loading, empty, error, offline and populated states with message keys in "en" and "it"
- **AND** phone and desktop stories exist for each state
- **TAGS** @app

### Requirement: Reference module
A reference module SHALL implement every building block end to end and SHALL be kept passing all checks, as the example agents imitate.

#### Scenario: GP-003 Reference module stays exemplary
- **GIVEN** the reference module
- **WHEN** L1 runs
- **THEN** it passes every check including mutation score at the domain threshold
- **TAGS** @app

### Requirement: Area-specific guidance
Each package and module SHALL carry short agent guidance stating its purpose, its allowed dependencies and its local conventions, and repeatable tasks SHALL have dedicated agent skills.

#### Scenario: GP-004 Module without guidance fails the build
- **GIVEN** a new module without its guidance file
- **WHEN** the architecture check runs
- **THEN** the check fails naming the module
- **TAGS** @app

### Requirement: Generated documentation cannot drift
The port catalogue, the permission matrix, the message key catalogue and the feature flag list in the documentation SHALL be generated from the code, and L1 SHALL fail when the committed version differs.

#### Scenario: GP-005 Stale port catalogue fails the build
- **GIVEN** a pull request adds a port without regenerating the documentation
- **WHEN** L1 runs
- **THEN** the documentation drift check fails naming the missing port
- **TAGS** @app
