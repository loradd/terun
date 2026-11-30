# Spec Delta

## Purpose

Shows the application, its emails and its documents in each user's language, with translations that administrators can override and extend at runtime.

## ADDED Requirements

### Requirement: Shipped locales and user preference
The application SHALL ship English and Italian and SHALL use the user's preferred locale, falling back to the organization default and then to English.

#### Scenario: LO-001 User preference wins
- **GIVEN** the organization default locale is "en"
- **AND** "E1" prefers "it"
- **WHEN** "E1" opens the expenses screen
- **THEN** every label is shown in Italian
- **TAGS** @ui @i18n

#### Scenario: LO-002 Missing translation falls back
- **GIVEN** locale "de" was added with no translation for key "expenses.title"
- **WHEN** a user with locale "de" opens the expenses screen
- **THEN** the title uses the organization default locale
- **TAGS** @app

### Requirement: Runtime translation overrides
Administrators SHALL be able to override any message and add a locale without a release; overrides SHALL keep the same placeholders as the source message and SHALL reach devices at their next synchronization, also offline afterwards.

#### Scenario: LO-003 Override a message
- **GIVEN** key "expenses.submit" is "Submit" in "en"
- **WHEN** "A1" overrides it with "Send for approval"
- **AND** "E1" synchronizes
- **THEN** the button reads "Send for approval" also when offline
- **TAGS** @app @ui @offline

#### Scenario: LO-004 Override with wrong placeholders is rejected
- **GIVEN** key "sync.pending" is "{count, plural, one {# change} other {# changes}} not yet synchronized"
- **WHEN** "A1" saves an override without the "count" argument
- **THEN** the override is rejected with error "i18n.placeholderMismatch"
- **TAGS** @domain @app

### Requirement: Locale-aware formatting
Dates, times, numbers and amounts SHALL be formatted for the user's locale and time zone.

#### Scenario: LO-005 Amount and date formatting
- **GIVEN** an amount of 1234.5 EUR on "2026-10-05"
- **WHEN** it is shown to a user with locale "it"
- **THEN** it reads "1.234,50 €" and "05/10/2026"
- **AND** to a user with locale "en" it reads "€1,234.50" and "10/5/2026"
- **TAGS** @domain @i18n
