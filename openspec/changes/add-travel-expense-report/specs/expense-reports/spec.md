# Spec Delta

## Purpose

Lets employees record expenses with receipts and submit a signed monthly expense report that their manager approves, producing the document the payroll office needs.

## ADDED Requirements

### Requirement: Record an expense
An employee SHALL be able to record an expense with date, category, description, amount, currency, optional trip and receipts, on a phone and offline.

#### Scenario: ER-001 Record an expense with a receipt photo offline
- **GIVEN** "E1" is offline
- **WHEN** "E1" records an expense on "2026-10-05" in category "train" of "48.90" "EUR" described "Northport to Eastfield"
- **AND** attaches a photo of the receipt
- **THEN** the expense appears in the "2026-10" report draft with total "48.90 EUR"
- **AND** the receipt is pending upload
- **TAGS** @app @ui @offline

#### Scenario: ER-002 Missing receipt where mandatory
- **GIVEN** category "lodging" requires a receipt
- **WHEN** "E1" records a "lodging" expense without a receipt
- **THEN** the expense is saved with warning "expense.receiptMissing"
- **AND** the report cannot be submitted until the receipt is attached
- **TAGS** @domain @app

#### Scenario: ER-003 Non-positive amount is rejected
- **WHEN** "E1" records an expense of "0.00" "EUR"
- **THEN** the expense is not saved with error "expense.amountNotPositive"
- **TAGS** @domain

### Requirement: Mileage expenses
For mileage expenses the system SHALL compute the amount as distance times the rate valid on the expense date.

#### Scenario: ER-004 Mileage computed from distance
- **GIVEN** the mileage rate is "0.50 EUR/km" from "2026-01-01"
- **WHEN** "E1" records a mileage expense of "123" km on "2026-10-12"
- **THEN** the amount is "61.50 EUR"
- **TAGS** @domain

#### Scenario: ER-005 Rate change applies by date
- **GIVEN** the rate is "0.50 EUR/km" until "2026-10-15" and "0.55 EUR/km" from "2026-10-16"
- **WHEN** "E1" records "100" km on "2026-10-15" and "100" km on "2026-10-16"
- **THEN** the amounts are "50.00 EUR" and "55.00 EUR"
- **TAGS** @domain

### Requirement: Foreign currency
Expenses in a foreign currency SHALL record the exchange rate and SHALL be converted to the organization currency, rounding half-up to the cent per line.

#### Scenario: ER-006 Conversion per line
- **GIVEN** the organization currency is "EUR"
- **WHEN** "E1" records "100.00 CHF" with rate "1.0657"
- **THEN** the converted amount is "106.57 EUR"
- **TAGS** @domain

### Requirement: Monthly report summary
The monthly report SHALL show every expense of the period and the totals per document column and overall, identical on the device and in the final document.

#### Scenario: ER-007 Totals per column
- **GIVEN** in "2026-10" "E1" has "train" "48.90", "train" "52.10", "lodging" "180.00" and "meals" "23.40" EUR
- **AND** categories map to columns "rail", "rail", "lodging" and "meals"
- **WHEN** "E1" opens the "2026-10" report
- **THEN** the column totals are rail "101.00", lodging "180.00", meals "23.40"
- **AND** the total to reimburse is "304.40 EUR"
- **TAGS** @domain @ui @offline

### Requirement: Submit with signature
An employee SHALL submit a report by signing it; submission SHALL require a fresh authentication and SHALL produce a locked PDF that records the signer, time and document fingerprint.

#### Scenario: ER-008 Submit a complete report
- **GIVEN** the "2026-10" report of "E1" has 4 expenses with all required receipts
- **WHEN** "E1" signs and submits it
- **THEN** the report status is "submitted"
- **AND** a PDF titled with the employee, the period "October 2026" and the total is stored
- **AND** the report appears in the approval queue of "M1"
- **TAGS** @app @ui

#### Scenario: ER-009 Submit offline is queued
- **GIVEN** "E1" is offline
- **WHEN** "E1" submits the "2026-10" report
- **THEN** the report shows "submission pending connection"
- **AND** fresh authentication and the PDF are completed when the device is back online
- **TAGS** @ui @offline

#### Scenario: ER-010 Empty report cannot be submitted
- **GIVEN** the "2026-11" report of "E1" has no expenses
- **WHEN** "E1" submits it
- **THEN** submission is rejected with error "expense-report.empty"
- **TAGS** @domain

#### Scenario: ER-011 Submitted report is locked
- **GIVEN** the "2026-10" report of "E1" is submitted
- **WHEN** "E1" edits one of its expenses
- **THEN** the edit is rejected with error "expense-report.locked"
- **TAGS** @domain @app

### Requirement: Manager decision
A user allowed to approve the report SHALL approve it or reject it with a mandatory note, from a phone.

#### Scenario: ER-012 Approve from the phone
- **GIVEN** the "2026-10" report of "E1" is submitted
- **WHEN** "M1" opens it on a phone, views a receipt and approves it
- **THEN** the report status is "approved"
- **AND** the PDF includes "Approved by M1" with date and fingerprint
- **AND** event "expense-report.approved" is recorded once
- **TAGS** @app @ui

#### Scenario: ER-013 Reject requires a note
- **WHEN** "M1" rejects the report of "E1" without a note
- **THEN** the rejection is refused with error "expense-report.noteRequired"
- **TAGS** @domain @ui

#### Scenario: ER-014 Rejection returns the report to the employee
- **WHEN** "M1" rejects the report of "E1" with note "Hotel receipt missing for 6 Oct"
- **THEN** the report status is "draft"
- **AND** "E1" sees the note on the report
- **TAGS** @app @ui

#### Scenario: ER-015 Not allowed to decide
- **GIVEN** "M2" does not manage "E1" and has no delegation
- **WHEN** "M2" approves the report of "E1"
- **THEN** the action is denied with error "authz.denied"
- **TAGS** @app @api

### Requirement: Reopen after approval
Only an approver SHALL be able to reopen an approved report that has not been delivered yet, with a note; reopening returns it to draft.

#### Scenario: ER-016 Reopen before delivery
- **GIVEN** the report of "E1" is approved and its delivery is still queued
- **WHEN** "M1" reopens it with note "Wrong currency on line 3"
- **THEN** the report status is "draft"
- **AND** the queued delivery is cancelled
- **TAGS** @app

### Requirement: Audit trail
Every report transition SHALL record actor, time, previous and new status, note and document fingerprint.

#### Scenario: ER-017 Audit of the lifecycle
- **GIVEN** "E1" submitted and "M1" approved the "2026-10" report
- **THEN** the audit trail lists "submitted" by "E1" and "approved" by "M1" with times and fingerprints
- **TAGS** @app
