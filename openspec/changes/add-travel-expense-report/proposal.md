# Proposal

## Why
Today employees fill a spreadsheet each month, export it, sign it, email it to their manager with
the receipts, and the manager forwards it, approved, to the payroll office. Mistakes are frequent
(wrong file format, wrong month in the subject, missing receipts) and the process cannot be done
from a phone. This change digitizes it end to end: record on the go, submit monthly, approve on
the phone, deliver automatically in the format the manager configured.

## What Changes
- Business trips and expenses recorded on the phone, also offline, with receipt photos.
- Mileage expenses computed from distance and the configured rate.
- Monthly expense report per employee: summary, PDF generation, employee signature, submission.
- Manager approval or rejection with a note, from the phone.
- On approval: email to configured recipients (e.g. payroll office) with the approved PDF and receipts.
- Communications section: managers design email templates with a drag & drop editor, preview, test send, publish, roll back.
- Delivery tracking: sent, failed, retried; visible to managers and administrators.

## Capabilities

### New Capabilities
- `business-trips`: recording trips (dates, destination, purpose, customer or project, transport).
- `expense-reports`: expenses, receipts, mileage, the monthly report lifecycle, signature, approval, document.
- `communication-templates`: designing, previewing, versioning and publishing email templates.
- `mail-delivery`: sending event-driven emails reliably and tracking their delivery.

### Modified Capabilities
None.

## Impact
New modules `expenses` and `notifications`; ports `DocumentRenderer`, `DocumentSigner`, `FileStorage`,
`MalwareScanner`, `MileageRatePolicy`, `ExchangeRateProvider`, `MailSender`, `TemplateRenderer`, `TemplateEditor`.

## Out of scope
Cash advances, per-diem allowances, corporate cards reconciliation, receipt OCR, direct payroll integration,
attendance/leave/on-call (later changes).

## Dependencies
`establish-engineering-foundation`, `add-platform-core`.
