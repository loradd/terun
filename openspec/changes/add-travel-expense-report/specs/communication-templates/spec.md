# Spec Delta

## Purpose

Lets managers design the emails the system sends — layout, wording, recipients and attachments — with a visual drag-and-drop editor, without code and without a release.

## ADDED Requirements

### Requirement: Visual template editing
A user with permission "mail-template:manage" SHALL compose a template for an event by arranging blocks from a palette and editing their properties, with a live preview.

#### Scenario: CT-001 Compose a template from blocks
- **GIVEN** "M1" holds "mail-template:manage"
- **WHEN** "M1" opens the template for event "expense-report.approved"
- **AND** drags a "heading", a "paragraph" and a "totals summary" block
- **THEN** the live preview shows the three blocks with sample data
- **TAGS** @ui

#### Scenario: CT-002 Without permission the section is hidden and protected
- **GIVEN** "E1" lacks "mail-template:manage"
- **THEN** the Communications section is not shown to "E1"
- **AND** saving a template as "E1" through the API returns "403"
- **TAGS** @app @api

### Requirement: Typed variables
Templates SHALL use only the variables defined for their event; a template referencing an unknown variable SHALL NOT be published.

#### Scenario: CT-003 Insert a variable from the menu
- **WHEN** "M1" inserts variable "employee.lastName" into the subject
- **THEN** the preview subject shows the sample last name
- **TAGS** @ui

#### Scenario: CT-004 Unknown variable blocks publishing
- **GIVEN** a draft whose paragraph references "employee.iban"
- **WHEN** "M1" publishes it
- **THEN** publishing is refused with error "template.unknownVariable" naming "employee.iban"
- **TAGS** @domain @app

### Requirement: Recipients and attachments
A template SHALL define recipients by role (requester, approver) or fixed address, optional cc, a subject, and attachments chosen among the event's documents.

#### Scenario: CT-005 Payroll office as fixed recipient
- **WHEN** "M1" sets recipient "payroll@example.test", cc role "requester", and attachments "approved report PDF" and "receipts"
- **AND** publishes the template
- **THEN** the next "expense-report.approved" email goes to "payroll@example.test" with cc the employee and both attachments
- **TAGS** @app

### Requirement: Safe blocks only
The palette SHALL contain only blocks that render consistently in common email clients; free HTML SHALL NOT be accepted.

#### Scenario: CT-006 Raw HTML is rejected
- **WHEN** a template containing a raw HTML block is saved through the API
- **THEN** it is rejected with error "template.invalidBlock"
- **TAGS** @app @api

### Requirement: Localized content
Text blocks and the subject SHALL hold one value per enabled locale; emails SHALL be rendered in each recipient's locale, falling back to the organization default.

#### Scenario: CT-007 Recipient locale
- **GIVEN** the subject is "Expense report - {period}" in "en" and "Nota spese - {period}" in "it"
- **AND** the requester prefers "it" and the fixed recipient has no preference with default "en"
- **WHEN** the email is sent
- **THEN** the requester's copy subject starts with "Nota spese"
- **AND** the fixed recipient's subject starts with "Expense report"
- **TAGS** @app @i18n

### Requirement: Preview and test send
The editor SHALL preview a template with sample data or a chosen real record and SHALL send a test email only to the editing user.

#### Scenario: CT-008 Test send goes only to the editor
- **WHEN** "M1" sends a test of a template whose recipient is "payroll@example.test"
- **THEN** exactly one email is sent, to "M1"
- **AND** its subject is prefixed with the "test" marker in the user's language
- **TAGS** @app

### Requirement: Versions
Templates SHALL have drafts and published versions with history, comparison and rollback; each publication SHALL be audited; queued emails SHALL use the version published when their event occurred.

#### Scenario: CT-009 Rollback
- **GIVEN** versions 1 and 2 are published and 2 is current
- **WHEN** "M1" rolls back to version 1
- **THEN** version 3 is published with the content of version 1
- **AND** the audit trail records the rollback by "M1"
- **TAGS** @app

#### Scenario: CT-010 Queued email keeps its version
- **GIVEN** an approval event occurred while version 2 was published
- **AND** its email is still queued
- **WHEN** "M1" publishes version 3
- **THEN** the queued email is rendered with version 2
- **TAGS** @app

### Requirement: Use on mobile
On a phone the Communications section SHALL allow preview, test send, publish and rollback; block editing MAY require a tablet or desktop screen.

#### Scenario: CT-011 Publish from the phone
- **GIVEN** a valid draft created on desktop
- **WHEN** "M1" opens it on a phone
- **THEN** "M1" can preview it and publish it
- **TAGS** @ui
