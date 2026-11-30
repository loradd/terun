# Spec Delta

## Purpose

Lets employees record business trips on the go, giving context to the expenses incurred while travelling.

## ADDED Requirements

### Requirement: Record a trip
An employee SHALL be able to record a trip with departure and return date-times, origin, destination, purpose, optional customer or project, and means of transport.

#### Scenario: BT-001 Record a trip on the phone
- **GIVEN** "E1" is signed in on a phone
- **WHEN** "E1" records a trip from "Northport" to "Eastfield" departing "2026-10-05 07:10" and returning "2026-10-07 19:40" by "train" for project "P-100"
- **THEN** the trip appears in "My trips" with status "draft"
- **TAGS** @app @ui @offline

#### Scenario: BT-002 Return before departure is rejected
- **WHEN** "E1" records a trip departing "2026-10-07 08:00" and returning "2026-10-05 18:00"
- **THEN** the trip is not saved
- **AND** the return field shows error "trip.returnBeforeDeparture"
- **TAGS** @domain @ui

### Requirement: Trips belong to the report of their period
Expenses linked to a trip SHALL be counted in the monthly report of each expense's own date, even when a trip spans two months.

#### Scenario: BT-003 Trip across months
- **GIVEN** a trip from "2026-10-30" to "2026-11-02"
- **AND** a lodging expense on "2026-10-30" and a train expense on "2026-11-02"
- **THEN** the lodging is in the "2026-10" report
- **AND** the train is in the "2026-11" report
- **TAGS** @domain

### Requirement: Locked trips
A trip SHALL NOT be editable while any of its expenses belongs to a submitted or approved report.

#### Scenario: BT-004 Editing a trip with submitted expenses
- **GIVEN** a trip whose expenses are in the submitted "2026-10" report
- **WHEN** "E1" changes the destination
- **THEN** the change is rejected with error "trip.locked"
- **TAGS** @domain @app
