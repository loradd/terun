# Spec Delta

## Purpose

Decides what each user may do, through configurable roles whose permissions are scoped to their own data, their subtree or everything, plus temporary delegations.

## ADDED Requirements

### Requirement: Scoped permissions
A permission SHALL grant an action on a resource type within a scope of "own", "subtree" or "all".

#### Scenario: AC-001 Permission decisions by scope
- **GIVEN** "M1" manages "E1"
- **AND** role "manager" grants "expense-report:approve@subtree"
- **AND** "M1" has role "manager"
- **THEN** "M1" may approve the report of "E1"
- **AND** "M1" may not approve the report of "E9" outside the subtree
- **TAGS** @domain

### Requirement: Nobody approves their own requests
No permission or delegation SHALL allow a user to approve their own request.

#### Scenario: AC-002 Self-approval is denied even with scope all
- **GIVEN** "A1" holds "expense-report:approve@all"
- **WHEN** "A1" approves their own report
- **THEN** the action is denied with error "authz.selfApproval"
- **TAGS** @domain @app

### Requirement: Configurable roles
Administrators SHALL be able to create roles, assign permissions and assign roles to users; changes SHALL take effect at the next authorization decision and be audited.

#### Scenario: AC-003 Grant a new role
- **GIVEN** role "payroll-viewer" grants "expense-report:read@all"
- **WHEN** "A1" assigns "payroll-viewer" to "B1"
- **THEN** "B1" may read the report of "E1"
- **AND** "B1" may not approve it
- **TAGS** @app

### Requirement: Delegations
A user SHALL be able to delegate selected permissions to another user for a date range; the delegate acts on behalf of the delegator and the audit trail SHALL record both.

#### Scenario: AC-004 Delegate approves during the delegation window
- **GIVEN** "M1" delegated "expense-report:approve@subtree" to "M2" from "2026-08-01" to "2026-08-21"
- **WHEN** "M2" approves the report of "E1" on "2026-08-10"
- **THEN** the report is approved
- **AND** the audit records "M2" acting on behalf of "M1"
- **TAGS** @app

#### Scenario: AC-005 Delegation outside the window is denied
- **GIVEN** the same delegation
- **WHEN** "M2" approves the report of "E1" on "2026-08-25"
- **THEN** the action is denied
- **TAGS** @domain

### Requirement: The server decides
The client SHALL use permissions only to show or hide actions; every command SHALL be re-authorized by the server.

#### Scenario: AC-006 Stale permission on the device
- **GIVEN** "M1" lost the manager role while their phone was offline
- **AND** "M1" approved the report of "E1" offline
- **WHEN** the phone synchronizes
- **THEN** the approval is rejected with reason "authz.denied"
- **AND** "M1" sees the rejection and the report is shown as submitted again
- **TAGS** @app @ui @offline
