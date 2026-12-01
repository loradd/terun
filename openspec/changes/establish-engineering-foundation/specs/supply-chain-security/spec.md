# Spec Delta

## Purpose

Reduces the risk of compromised or low-quality dependencies and unverifiable commits entering the code base.

## ADDED Requirements

### Requirement: Cool-down for new dependency versions
A dependency version SHALL NOT be installed until it has been published for at least the configured minimum age, except for security fixes approved by a code owner.

#### Scenario: SC-001 Too-recent version is refused
- **GIVEN** the minimum release age is 7 days
- **WHEN** a pull request upgrades a dependency to a version published 2 days ago
- **THEN** the install fails naming the package and its publication date
- **TAGS** @app

### Requirement: Install scripts are blocked by default
Package install scripts SHALL run only for dependencies in an explicit allowlist.

#### Scenario: SC-002 Unlisted install script does not run
- **GIVEN** a new dependency with a postinstall script not in the allowlist
- **WHEN** dependencies are installed
- **THEN** the script is not executed and CI reports it for review
- **TAGS** @app

### Requirement: New dependencies are reviewed
Adding a runtime dependency SHALL require registration of its adapter folder, an AGPL-compatible license, and a health report (maintenance activity, known vulnerabilities, supply-chain score) attached to the pull request.

#### Scenario: SC-003 Dependency health report
- **WHEN** a pull request adds a runtime dependency
- **THEN** the summary comment shows its license, last release date, open advisories and supply-chain score
- **TAGS** @app

### Requirement: Signed commits
Commits reaching protected branches SHALL be signed and verified.

#### Scenario: SC-004 Unsigned commit blocks the merge
- **GIVEN** a pull request containing an unsigned commit
- **WHEN** merging is attempted
- **THEN** the merge is blocked
- **TAGS** @app
