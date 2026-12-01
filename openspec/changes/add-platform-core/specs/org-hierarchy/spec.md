# Spec Delta

## Purpose

Models who reports to whom as a configurable tree, the basis for approvals and visibility.

## ADDED Requirements

### Requirement: Tree with one direct manager
Each user SHALL have at most one direct manager, and the hierarchy SHALL contain no cycles.

#### Scenario: HI-001 Assign a manager
- **GIVEN** users "M1" and "E1" without managers
- **WHEN** "A1" sets "M1" as manager of "E1"
- **THEN** "E1" is a direct report of "M1"
- **TAGS** @domain @app

#### Scenario: HI-002 Cycle is rejected
- **GIVEN** "M1" manages "M2" and "M2" manages "E1"
- **WHEN** "A1" sets "E1" as manager of "M1"
- **THEN** the change is rejected with error "hierarchy.cycle"
- **TAGS** @domain

#### Scenario: HI-003 Self-management is rejected
- **WHEN** "A1" sets "E1" as manager of "E1"
- **THEN** the change is rejected with error "hierarchy.cycle"
- **TAGS** @domain

### Requirement: Subtree
The subtree of a user SHALL be all direct and indirect reports.

#### Scenario: HI-004 Indirect reports are in the subtree
- **GIVEN** "M1" manages "M2" and "M2" manages "E1"
- **THEN** the subtree of "M1" is "M2" and "E1"
- **AND** the subtree of "E1" is empty
- **TAGS** @domain

### Requirement: Hierarchy changes are audited
Every hierarchy change SHALL record who made it, when, and the previous and new manager.

#### Scenario: HI-005 Moving a user is audited
- **GIVEN** "E1" reports to "M1"
- **WHEN** "A1" moves "E1" under "M2"
- **THEN** the audit log contains actor "A1", user "E1", previous manager "M1" and new manager "M2"
- **TAGS** @app

#### Scenario: HI-006 Pending approvals follow the new manager
- **GIVEN** "E1" has a submitted request awaiting "M1"
- **WHEN** "A1" moves "E1" under "M2"
- **THEN** the request awaits "M2"
- **TAGS** @app
