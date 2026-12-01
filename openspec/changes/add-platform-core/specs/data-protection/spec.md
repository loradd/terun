# Spec Delta

## Purpose

Protects employees' personal data (expenses, travel, working hours, locations) as required by the GDPR: classified fields, minimal access, defined retention, export and erasure, and an auditable record of access.

## ADDED Requirements

### Requirement: Personal data is classified
Every stored field SHALL be classified as "personal", "special" or "non-personal"; an unclassified field SHALL fail the build.

#### Scenario: DP-001 Unclassified field fails the build
- **GIVEN** a migration adds field "trip.companion_name" without classification
- **WHEN** the data classification check runs
- **THEN** it fails naming the field
- **TAGS** @app

### Requirement: Retention periods
Each category of personal data SHALL have a configured retention period after which it is deleted or anonymized, while keeping the records the organization must legally keep.

#### Scenario: DP-002 Expired receipts are deleted
- **GIVEN** the retention of receipt files is configured to 10 years after the report period
- **AND** a receipt belongs to period "2016-10"
- **WHEN** the retention job runs on "2026-11-01"
- **THEN** the receipt file is deleted
- **AND** the report keeps its totals with a note "receipt removed by retention policy"
- **TAGS** @app

### Requirement: Access to one's own data
An employee SHALL be able to export all their personal data in a machine-readable format from the app.

#### Scenario: DP-003 Export my data
- **WHEN** "E1" requests a data export from the profile screen on a phone
- **THEN** "E1" receives a downloadable archive with their trips, expenses, reports, receipts and audit entries about them
- **AND** the export is recorded in the audit trail
- **TAGS** @app @ui

### Requirement: Erasure and anonymization
Administrators SHALL be able to erase or anonymize a former user's personal data, except data under a legal retention obligation, which SHALL be restricted and kept only until the obligation ends.

#### Scenario: DP-004 Anonymize a former employee
- **GIVEN** "E7" left the organization and has approved reports still under legal retention
- **WHEN** "A1" requests erasure for "E7"
- **THEN** profile and contact data of "E7" are anonymized
- **AND** the approved reports are kept, restricted to users with "expense-report:read@all"
- **TAGS** @app

### Requirement: Access to others' data is audited
Every read of another person's personal data SHALL be recorded with reader, subject, purpose and time.

#### Scenario: DP-005 Manager viewing receipts is audited
- **WHEN** "M1" opens a receipt of "E1"
- **THEN** the audit trail records "M1" viewing a receipt of "E1" for purpose "approval"
- **TAGS** @app

### Requirement: Personal data on devices
Personal data stored on a device SHALL be limited to what the user may see, SHALL be removed at sign-out, and SHALL be removed when the server reports the user suspended.

#### Scenario: DP-006 Suspended user's device is wiped at next sync
- **GIVEN** "E1" was suspended while their phone was offline
- **WHEN** the phone synchronizes
- **THEN** all local data of "E1" is removed and the sign-in screen is shown
- **TAGS** @app @ui @offline
