# Spec Delta

## Purpose

Decouples merging code from releasing features, so unfinished work can live on main while the release train keeps moving.

## ADDED Requirements

### Requirement: Unfinished features are behind flags
A capability whose change is not yet archived SHALL be reachable only through a feature flag; flags SHALL default to off outside the alpha channel.

#### Scenario: FF-001 Flag on in alpha, off in beta
- **GIVEN** flag "expense-reports.mileage" is unreleased
- **WHEN** the app runs on the alpha channel
- **THEN** the mileage option is available
- **AND** on the beta channel the mileage option is not shown and its commands are rejected with "feature.disabled"
- **TAGS** @app @ui

### Requirement: Flags are evaluated on device and server alike
Flag values SHALL reach devices through synchronization, SHALL be cached for offline use, and the server SHALL enforce them on every command.

#### Scenario: FF-002 Offline device keeps the last known flags
- **GIVEN** flag "expense-reports.mileage" was on at the last sync
- **WHEN** the device is offline
- **THEN** the mileage option is still available
- **AND** a mileage command synced after the flag was turned off is rejected with "feature.disabled" and shown to the user
- **TAGS** @app @ui @offline

### Requirement: Flags are temporary
Every flag SHALL have an owner and an expiry; an expired flag SHALL fail L1 until it is removed or its expiry is extended through a reviewed change.

#### Scenario: FF-003 Expired flag fails the build
- **GIVEN** flag "expense-reports.mileage" expired on "2027-01-31"
- **WHEN** L1 runs on "2027-02-01"
- **THEN** the flag check fails naming the flag and its owner
- **TAGS** @app
