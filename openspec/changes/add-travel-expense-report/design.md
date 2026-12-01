# Design

## Context
Current process (anonymized): a spreadsheet template with one row per expense and one column per
category (flights, tolls, road transport, meals, conferences, kilometres, mileage allowance,
miscellaneous) plus exchange rate, currency and total; header with employee, department, period,
approver and mileage rate; footer asking to attach receipts. The employee exports it to PDF, signs it
and emails it with the receipts (one PDF per receipt) to the manager. The manager replies "approved"
by forwarding everything to the external payroll office. Observed problems: spreadsheet sent instead
of a signed PDF, wrong month in the subject, categories not fitting the columns (train tickets and
lodging ended in "miscellaneous").

## Goals / Non-Goals
**Goals:** the whole flow on a phone, offline where possible; one monthly report per employee;
delivery in the manager's configured format; zero manual file handling.
**Non-Goals:** advances, per diem, OCR, payroll integration.

## Decisions

### T1 — Monthly report as the approval unit
- **Decision:** trips and expenses are recorded continuously; the approval unit is the employee's
  **monthly expense report** that collects the period's expenses. Trips group expenses and give context.
- **Rationale:** matches the current monthly process and the payroll cycle.
- **Alternatives considered:** approval per trip (more approvals, payroll still needs a monthly total).

### T2 — Report lifecycle
- **Decision:** `draft → submitted → approved → delivered`, with `rejected → draft` (rework) and
  `draft → cancelled`. Delivery failures keep the report `approved` with a visible delivery error and retries.
  Submitted and approved reports are locked; corrections after approval require the manager to reopen.
- Every transition is a command (offline-capable), audited, and emits an event.

### T3 — Categories and document columns
- **Decision:** expense categories are configurable data (localized labels, optional receipt requirement,
  mileage flag) and each maps to one column of the document. Defaults include train and lodging,
  which the old template lacked.

### T4 — Signature
- **Decision:** `DocumentSigner` port. First adapter: simple electronic signature — the employee confirms
  with a fresh authentication (passkey or MFA); the PDF embeds signer, timestamp and document hash;
  the audit trail stores the hash. Approval adds the approver block the same way.
- **Alternatives considered:** handwritten signature image (weak evidence); advanced/qualified e-signature
  provider (stronger, costly; possible later as an adapter if the payroll office requires it).

### T5 — Documents
- **Decision:** `DocumentRenderer` port, HTML → PDF with headless Chromium on the server. The client shows
  an HTML preview offline using the shared domain totals; the final PDF is produced on the server at
  submission (employee-signed) and at approval (approver block added).
- Receipt files are renamed `YYYY-MM-DD - <category> - <description>.<ext>` when attached to emails.

### T6 — Email templates and delivery
- **Decision:** as in the Communications design: Puck editor adapter over our block palette, our own
  `TemplateDocument` JSON, React Email renderer, SMTP `MailSender`, transactional outbox, idempotency per
  event and recipient. Template scope: one published template per event per organization in v1.
- Default template for `expense-report.approved` reproduces today's email: subject
  "Expense report - {period.monthName} {period.year} - {employee.lastName}", short body stating the report
  is approved, attachments: approved PDF and receipts.

### T7 — Mileage and currency
- **Decision:** `MileageRatePolicy` returns the rate valid on the expense date (configured by admins with
  validity dates). `ExchangeRateProvider` manual adapter: the employee enters the rate for foreign-currency
  expenses; totals are in the organization currency, rounded half-up to the cent per line.

### Ports and architecture
New ports listed in the proposal; all have in-memory adapters and contract suites; rules R1–R12 hold.

## Risks / Trade-offs
- The payroll office may require a stronger signature → port ready, open question below.
- Large attachments (many receipts) may exceed provider limits → images compressed on device; ZIP above a configurable size.

## Open Questions
1. Is a simple electronic signature (re-authenticated confirmation + hash + audit) acceptable to the payroll office?
2. Should the PDF layout also be designed in the visual editor, or are configurable columns and header enough for v1?
3. Mileage: single rate per organization, or per vehicle type?
4. Are receipts mandatory for every category, or above a threshold?
5. Does any approval need a second level (e.g. above an amount)?
6. Cash advances: tracked in this change or later?
