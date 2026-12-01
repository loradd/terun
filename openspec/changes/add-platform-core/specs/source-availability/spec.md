# Spec Delta

## Purpose

Complies with the AGPL-3.0 network-use clause by offering every user the source code of the exact version they are using, and shows the license and version information.

## ADDED Requirements

### Requirement: Source link for the running version
Every running client and server SHALL offer users a link to the source code corresponding to the exact version they are using.

#### Scenario: SV-001 About screen links the exact source
- **GIVEN** the running version is "v0.4.0-beta.2" built from commit "abc1234"
- **WHEN** "E1" opens the About screen on a phone
- **THEN** the screen shows the version "v0.4.0-beta.2"
- **AND** a "Source code" link points to the repository at that tag
- **TAGS** @app @ui @offline

#### Scenario: SV-002 API exposes version and source
- **WHEN** a client calls the public version endpoint
- **THEN** the response contains the version, the commit and the source URL
- **TAGS** @api

### Requirement: License notices
The client SHALL show the project license and the licenses of bundled third-party components.

#### Scenario: SV-003 Third-party notices
- **WHEN** "E1" opens "Licenses" from the About screen
- **THEN** the project license "AGPL-3.0-only" and the list of bundled components with their licenses are shown
- **TAGS** @ui @i18n
