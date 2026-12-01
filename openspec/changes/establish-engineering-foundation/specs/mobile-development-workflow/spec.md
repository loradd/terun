# Spec Delta

## Purpose

Makes the whole development loop — specifying, reviewing, verifying, approving and releasing — possible from a phone, with agents working in cloud sessions and humans deciding on GitHub.

## ADDED Requirements

### Requirement: No local machine required
Every step of the workflow SHALL be executable from cloud agent sessions and GitHub, without a local development machine.

#### Scenario: MW-001 Fresh cloud session is ready to work
- **GIVEN** a new cloud agent session on the repository
- **WHEN** the session starts
- **THEN** dependencies are installed and "pnpm check" passes without manual steps
- **TAGS** @app

### Requirement: Pull request preview on the phone
Every pull request that changes the client SHALL get a preview URL of the app running entirely in the browser with in-memory adapters and fictional data.

#### Scenario: MW-002 Preview link on the pull request
- **GIVEN** a pull request changing the expense entry screen
- **WHEN** L1 completes
- **THEN** the pull request has a comment with a preview URL
- **AND** opening it on a phone shows the app signed in as fictional user "E1" with seeded data
- **TAGS** @app

#### Scenario: MW-003 Preview works offline after first load
- **GIVEN** the preview was opened once on a phone
- **WHEN** the phone goes offline and the preview is reopened
- **THEN** the app loads and the seeded data is available
- **TAGS** @app

#### Scenario: MW-004 Preview removed when the pull request closes
- **WHEN** the pull request is merged or closed
- **THEN** its preview URL no longer serves the app
- **TAGS** @app

### Requirement: Evidence readable on a phone
Each pull request SHALL have a single summary comment, updated on every run, with check results, links to HTML reports and screenshots of affected screens on phone and desktop viewports.

#### Scenario: MW-005 Summary comment with screenshots
- **GIVEN** a pull request touching 2 screens
- **WHEN** L1 completes
- **THEN** the summary comment shows each check status and links to coverage, mutation, acceptance and accessibility reports
- **AND** shows phone and desktop screenshots of the 2 screens
- **TAGS** @app

### Requirement: Agents follow their pull requests
An agent that opens a pull request SHALL watch its checks and review comments and push fixes, and SHALL NOT merge it.

#### Scenario: MW-006 Agent fixes a failing check
- **GIVEN** an agent opened a pull request whose lint check fails
- **WHEN** the failure is reported to the agent session
- **THEN** the agent pushes a fix to the same branch
- **AND** the pull request is left for a human to merge
- **TAGS** @app
