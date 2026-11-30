# Spec Delta

## Purpose

Sends event-driven emails reliably — never lost, never duplicated — and makes their delivery status visible.

## ADDED Requirements

### Requirement: Email on approved expense report
When an expense report is approved, the system SHALL send the email defined by the published template for "expense-report.approved".

#### Scenario: MD-001 Approved report is delivered
- **GIVEN** the published template sends to "payroll@example.test" with the approved PDF and 4 receipts
- **WHEN** "M1" approves the "2026-10" report of "E1"
- **THEN** one email is delivered to "payroll@example.test" with 5 attachments
- **AND** the receipts are named like "2026-10-05 - train - Northport to Eastfield.pdf"
- **AND** the report status becomes "delivered"
- **TAGS** @app

#### Scenario: MD-002 Subject always matches the period
- **GIVEN** the subject template is "Expense report - {period.monthName} {period.year} - {employee.lastName}"
- **WHEN** the "2026-10" report of "E1" (last name "Example") is delivered
- **THEN** the subject is "Expense report - October 2026 - Example"
- **TAGS** @app @i18n

### Requirement: Never lost, never duplicated
The email SHALL be recorded in the same transaction as the event and delivered at least once by retries, while recipients SHALL receive it at most once.

#### Scenario: MD-003 Server restart before sending
- **GIVEN** the approval is committed and the server stops before sending
- **WHEN** the server restarts
- **THEN** the email is delivered once
- **TAGS** @app

#### Scenario: MD-004 Temporary failure is retried
- **GIVEN** the mail server rejects the first 2 attempts with a temporary error
- **WHEN** the worker retries with backoff
- **THEN** the third attempt succeeds and the email is delivered once
- **TAGS** @app

### Requirement: Failures are visible and actionable
After the maximum number of attempts, or on a permanent error, the delivery SHALL be marked failed, the report SHALL stay approved, and managers and administrators SHALL see the error and be able to retry.

#### Scenario: MD-005 Permanent failure
- **GIVEN** the recipient address is rejected permanently
- **WHEN** delivery is attempted
- **THEN** the delivery is "failed" with reason "recipient rejected"
- **AND** "M1" sees the failure on the report and can retry after fixing the template
- **TAGS** @app @ui

### Requirement: No real mail outside production
Non-production environments SHALL NOT deliver email to real recipients.

#### Scenario: MD-006 Test environment captures email
- **GIVEN** the environment is "test"
- **WHEN** a report is approved
- **THEN** the email is captured by the local mail catcher
- **AND** no message leaves the environment
- **TAGS** @app
