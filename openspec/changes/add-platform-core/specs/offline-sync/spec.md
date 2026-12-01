# Spec Delta

## Purpose

Lets every feature work on a phone without connectivity by keeping data on the device, queueing actions and synchronizing them reliably with the server.

## ADDED Requirements

### Requirement: Local-first reads and writes
The client SHALL read data from the device and SHALL record user actions locally first, so that they work without network.

#### Scenario: OS-001 Record while offline
- **GIVEN** "E1" is offline
- **WHEN** "E1" creates a trip "Northport to Eastfield" on "2026-10-05"
- **THEN** the trip is visible immediately with status "draft"
- **AND** it is marked "pending sync"
- **TAGS** @ui @offline

### Requirement: Queued actions are synchronized in order and exactly once
Queued actions SHALL be sent in creation order when connectivity returns, and the server SHALL apply each at most once.

#### Scenario: OS-002 Queue drains when back online
- **GIVEN** "E1" created 3 expenses while offline
- **WHEN** the device comes back online
- **THEN** the 3 expenses are applied on the server in creation order
- **AND** none is marked "pending sync"
- **TAGS** @app @ui @offline

#### Scenario: OS-003 Retried command is not applied twice
- **GIVEN** the server applied command "C1" but the response was lost
- **WHEN** the client sends "C1" again
- **THEN** the server returns the original result
- **AND** the expense exists once
- **TAGS** @app

### Requirement: Server-side rejections and conflicts are visible
When the server rejects a queued action or detects a conflict, the client SHALL restore the server state and SHALL tell the user what was not applied and why.

#### Scenario: OS-004 Editing a report that was approved meanwhile
- **GIVEN** "E1" edited an expense offline in a report that "M1" approved online in the meantime
- **WHEN** "E1" synchronizes
- **THEN** the edit is rejected with reason "expense-report.locked"
- **AND** "E1" sees a notice with the rejected change and the reason
- **TAGS** @app @ui @offline

### Requirement: Changes from others reach the device
The client SHALL receive changes relevant to the user (own data, and subtree data for managers) made elsewhere.

#### Scenario: OS-005 Manager receives a newly submitted report
- **GIVEN** "M1" manages "E1"
- **WHEN** "E1" submits a report and "M1" synchronizes
- **THEN** the report appears in the approval queue of "M1" on the device
- **TAGS** @app @ui

#### Scenario: OS-006 Data outside visibility is never sent
- **GIVEN** "E2" is not in the subtree of "M1"
- **WHEN** "M1" synchronizes
- **THEN** no data of "E2" is received
- **TAGS** @app

### Requirement: Files captured offline
Photos and documents captured offline SHALL be stored on the device and uploaded later, resuming after interruptions.

#### Scenario: OS-007 Receipt photo uploaded after reconnection
- **GIVEN** "E1" photographed a receipt offline
- **WHEN** the device reconnects and the upload is interrupted at 60%
- **AND** the device reconnects again
- **THEN** the upload resumes and completes
- **AND** the receipt is linked to its expense on the server
- **TAGS** @app @ui @offline

### Requirement: Sync status is always visible
The client SHALL show whether there is unsynchronized data and when the last successful synchronization happened.

#### Scenario: OS-008 Stale data warning
- **GIVEN** the last successful sync was 3 days ago
- **AND** there are 2 pending actions
- **WHEN** "E1" opens the app
- **THEN** the app shows "2 changes not yet synchronized" and "last synchronized 3 days ago" in the user's language
- **TAGS** @ui @i18n
