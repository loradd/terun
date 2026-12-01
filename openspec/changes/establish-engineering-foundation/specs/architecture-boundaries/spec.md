# Spec Delta

## Purpose

Keeps the hexagonal architecture intact over time by making its dependency and structure rules executable checks that fail the build.

## ADDED Requirements

### Requirement: Pure domain
Code in the shared domain and kernel packages SHALL NOT import third-party packages, runtime built-ins, browser globals, application code or adapters.

#### Scenario: AB-001 Domain importing a library fails the build
- **GIVEN** a domain file that imports a third-party validation library
- **WHEN** the architecture check runs
- **THEN** the check fails
- **AND** the report names rule "R1" and the offending file
- **TAGS** @domain

#### Scenario: AB-002 Domain importing the kernel passes
- **GIVEN** a domain file that imports only the kernel and its own module
- **WHEN** the architecture check runs
- **THEN** the check passes
- **TAGS** @domain

### Requirement: Adapters are wired only in the composition root
Only the composition root of each app SHALL import adapters; application code SHALL depend on ports only.

#### Scenario: AB-003 Use case importing an adapter fails the build
- **GIVEN** a use case that imports the SMTP mail adapter
- **WHEN** the architecture check runs
- **THEN** the check fails naming rule "R4"
- **TAGS** @domain

### Requirement: Third-party libraries are confined to their adapter
Each third-party library SHALL be imported only from the adapter folder registered for it in the governance configuration.

#### Scenario: AB-004 Library used outside its adapter fails the build
- **GIVEN** the persistence library is registered for the persistence adapter folder only
- **AND** a UI component imports the persistence library
- **WHEN** the architecture check runs
- **THEN** the check fails naming rule "R7" and the library
- **TAGS** @domain

#### Scenario: AB-005 Unregistered library fails the build
- **GIVEN** a new third-party library not registered in the governance configuration
- **WHEN** any file imports it
- **AND** the architecture check runs
- **THEN** the check fails asking for the library to be registered with its adapter folder
- **TAGS** @domain

### Requirement: Modules interact through public APIs
A module SHALL import another module only through that module's public entry point.

#### Scenario: AB-006 Deep import into another module fails the build
- **GIVEN** the expenses module imports a use case file inside the org module
- **WHEN** the architecture check runs
- **THEN** the check fails naming rule "R5"
- **TAGS** @domain

### Requirement: No dependency cycles
The code base SHALL contain no circular dependency between files, modules or packages.

#### Scenario: AB-007 Cycle fails the build
- **GIVEN** file "a" imports file "b" and file "b" imports file "a"
- **WHEN** the architecture check runs
- **THEN** the check fails naming rule "R6" and the cycle path
- **TAGS** @domain

### Requirement: Every outbound port is replaceable
Every outbound port SHALL have a real adapter, an in-memory adapter and a contract test suite executed against both.

#### Scenario: AB-008 Port without in-memory adapter fails the build
- **GIVEN** an outbound port with only a real adapter
- **WHEN** the architecture check runs
- **THEN** the check fails naming rule "R8" and the port
- **TAGS** @domain

#### Scenario: AB-009 Adapter failing the contract suite fails the build
- **GIVEN** an in-memory adapter that returns items in a different order than the contract requires
- **WHEN** the contract tests run
- **THEN** the contract test for that adapter fails
- **TAGS** @app

### Requirement: No hard-coded user-facing text
User interface code and templates SHALL reference user-facing text by message key only.

#### Scenario: AB-010 Literal string in a screen fails the build
- **GIVEN** a screen component rendering the literal text "Submit"
- **WHEN** the lint check runs
- **THEN** the check fails naming rule "R12"
- **TAGS** @domain

### Requirement: Deterministic domain
Domain and application code SHALL obtain time and identifiers only through the clock and identifier ports, and SHALL NOT use ambient time, randomness or environment access.

#### Scenario: AB-011 Ambient time in the domain fails lint
- **GIVEN** a domain function that reads the current time directly
- **WHEN** the lint check runs
- **THEN** it fails asking to use the clock port
- **TAGS** @domain

### Requirement: Domain types instead of primitives
Amounts SHALL be modelled with the money type, calendar dates with the local date type and identifiers with branded identifier types; plain numbers or strings for these concepts SHALL fail the build.

#### Scenario: AB-012 Amount as a plain number fails the build
- **GIVEN** a domain entity with field "amount" typed as a plain number
- **WHEN** the architecture check runs
- **THEN** it fails naming the field and the expected money type
- **TAGS** @domain

### Requirement: Explicit errors and strict typing
Expected failures SHALL be returned as typed results rather than thrown; type assertions, non-null assertions and unchecked casts SHALL fail lint unless justified by an inline comment reviewed by a code owner.

#### Scenario: AB-013 Thrown business error fails lint
- **GIVEN** a use case that throws when a report is locked
- **WHEN** the lint check runs
- **THEN** it fails asking to return a typed error result
- **TAGS** @domain

#### Scenario: AB-014 Unjustified cast fails lint
- **GIVEN** code that casts an API response to a domain type without validation
- **WHEN** the lint check runs
- **THEN** it fails naming the cast
- **TAGS** @domain
