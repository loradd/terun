# Spec Delta

## Purpose

Makes secure design verifiable: authorization on every use case, validated input at every boundary, and no personal data leaking into logs, traces or errors.

## ADDED Requirements

### Requirement: Every use case is authorized
Every inbound use case SHALL declare the permission it requires and SHALL be invoked only through the authorization policy; a use case without a declared permission SHALL fail the build unless explicitly marked public with a justification.

#### Scenario: SD-001 Undeclared permission fails the build
- **GIVEN** a new use case "exportTrips" without a permission declaration
- **WHEN** the architecture check runs
- **THEN** the check fails naming "exportTrips"
- **TAGS** @app

#### Scenario: SD-002 Use case invoked without the policy is denied
- **GIVEN** use case "approveExpenseReport" requires "expense-report:approve"
- **WHEN** it is called by a principal without that permission
- **THEN** it returns "authz.denied" before any state is read or changed
- **TAGS** @app

### Requirement: Input validated at the boundary
Every inbound adapter SHALL validate input against the shared contracts before calling a use case; unvalidated input SHALL never reach the application layer.

#### Scenario: SD-003 Oversized payload is rejected at the edge
- **WHEN** a client sends an expense description of 100000 characters
- **THEN** the response is "400" with problem type "validation"
- **AND** no use case is invoked
- **TAGS** @api

### Requirement: No personal data in telemetry
Logs, traces, metrics and error responses SHALL NOT contain fields classified as personal data; such fields SHALL be redacted automatically.

#### Scenario: SD-004 Personal fields are redacted in logs
- **GIVEN** field "employee.email" is classified as personal data
- **WHEN** a use case logs an event containing that field
- **THEN** the log entry contains "[redacted]" in place of the value
- **TAGS** @app

### Requirement: Threat review for sensitive changes
A change touching authentication, authorization, personal data, files or external delivery SHALL include a threat review in its design, and its tasks SHALL include tests for each identified threat.

#### Scenario: SD-005 Missing threat review blocks the spec PR
- **GIVEN** a change adds capability "receipt-sharing" handling files
- **WHEN** spec validation runs
- **THEN** it fails because the design has no "Threat review" section
- **TAGS** @app
