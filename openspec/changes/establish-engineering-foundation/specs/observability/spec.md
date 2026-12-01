# Spec Delta

## Purpose

Makes the running system understandable: structured logs, traces and metrics behind a port, health endpoints, and correlation from a phone action to the server work it caused.

## ADDED Requirements

### Requirement: Structured, correlated telemetry
Server and client SHALL emit structured logs, traces and metrics through a telemetry port, and every synchronized command SHALL carry a correlation identifier from the device to the server.

#### Scenario: OB-001 Command traced end to end
- **GIVEN** "E1" submits a report offline and the device later synchronizes
- **WHEN** the server applies the command
- **THEN** the server trace carries the same correlation identifier recorded on the device
- **TAGS** @app

### Requirement: Health and readiness
The server SHALL expose liveness and readiness endpoints; readiness SHALL fail when the database or identity provider is unreachable.

#### Scenario: OB-002 Readiness fails without database
- **GIVEN** the database is unreachable
- **WHEN** the readiness endpoint is called
- **THEN** it returns "503" naming the failing dependency without secrets
- **TAGS** @api

### Requirement: Client errors are reported
Unhandled client errors SHALL be recorded locally and reported at the next synchronization, without personal data.

#### Scenario: OB-003 Offline crash reported later
- **GIVEN** the app hit an unhandled error while offline
- **WHEN** the device synchronizes
- **THEN** the server receives the error report with app version and correlation identifier
- **AND** without personal data
- **TAGS** @app @offline
