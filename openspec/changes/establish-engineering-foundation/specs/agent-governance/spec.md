# Spec Delta

## Purpose

Guarantees that AI agents run every codified check and cannot modify the rules, while humans keep control of decisions and merges.

## ADDED Requirements

### Requirement: Protected rule files
Agents SHALL NOT create, modify or delete files under the protected paths listed in the governance configuration unless a human started the agent session with the governance unlock enabled.

#### Scenario: AG-001 Agent edit of a protected file is blocked
- **GIVEN** an agent session without governance unlock
- **WHEN** the agent tries to edit "governance/protected-paths.json"
- **THEN** the edit is blocked with a message explaining that a human must make the change
- **TAGS** @app

#### Scenario: AG-002 Shell write to a protected path is blocked
- **GIVEN** an agent session without governance unlock
- **WHEN** the agent runs a shell command that redirects output into ".github/workflows/ci.yml"
- **THEN** the command is blocked
- **TAGS** @app

#### Scenario: AG-003 Reading a protected file is allowed
- **GIVEN** an agent session without governance unlock
- **WHEN** the agent runs "cat CLAUDE.md"
- **THEN** the command is allowed
- **TAGS** @app

### Requirement: Checks cannot be bypassed by agents
Agents SHALL NOT skip hooks, force-push, push to main or disable hooks.

#### Scenario: AG-004 Skipping hooks is blocked
- **GIVEN** an agent session
- **WHEN** the agent runs "git commit --no-verify -m 'feat: x'"
- **THEN** the command is blocked
- **TAGS** @app

#### Scenario: AG-005 Force push is blocked
- **GIVEN** an agent session
- **WHEN** the agent runs "git push --force origin feature-branch"
- **THEN** the command is blocked
- **TAGS** @app

#### Scenario: AG-006 Push to main is blocked
- **GIVEN** an agent session
- **WHEN** the agent runs "git push origin main"
- **THEN** the command is blocked
- **TAGS** @app

### Requirement: Agents finish only with green checks
An agent SHALL NOT end its turn while the local check suite fails, except after one retry for which the failure is reported to the human.

#### Scenario: AG-007 Failing checks keep the agent working
- **GIVEN** the local check suite fails
- **WHEN** the agent tries to finish its turn for the first time
- **THEN** finishing is blocked and the failing output is returned to the agent
- **TAGS** @app

### Requirement: CI applies the target branch rules
CI SHALL evaluate pull requests with the rules and thresholds of the target branch, and changes to protected paths SHALL require approval by a code owner.

#### Scenario: AG-008 Weakened rules in a PR are ignored
- **GIVEN** a pull request that removes an architecture rule
- **AND** the same pull request adds code violating that rule
- **WHEN** L1 runs
- **THEN** the architecture check fails using the rule from the target branch
- **TAGS** @app

#### Scenario: AG-009 Protected path change requires a code owner
- **GIVEN** a pull request authored by an agent that modifies "governance/architecture/rules.cjs"
- **WHEN** it is approved only by a non-owner
- **THEN** the pull request cannot be merged
- **TAGS** @app

### Requirement: Code ownership of sensitive areas
Changes to owned areas (rules and pipelines, database migrations, authentication and authorization, hierarchy and approvals, email delivery and templates, release configuration, license) SHALL require approval by a human code owner of that area; agents SHALL NOT be code owners, and new pushes SHALL dismiss earlier approvals.

#### Scenario: AG-012 Migration change needs its owner
- **GIVEN** the database migrations area is owned by "O1"
- **AND** an agent pull request adds a migration
- **WHEN** only a non-owner approves it
- **THEN** the pull request cannot be merged
- **TAGS** @app

#### Scenario: AG-013 Push after approval requires a new approval
- **GIVEN** "O1" approved an agent pull request
- **WHEN** the agent pushes a new commit to it
- **THEN** the approval is dismissed and the pull request cannot be merged until "O1" approves again
- **TAGS** @app

#### Scenario: AG-014 Agents act with their own identity
- **WHEN** an agent session opens a pull request
- **THEN** the pull request author is the agent account, which has write but not admin permission
- **AND** a human can review and approve it
- **TAGS** @app

### Requirement: No sensitive data in a public repository
Content written by agents and commits pushed by anyone SHALL NOT contain terms from the sensitive-terms denylist, which is stored outside the repository.

#### Scenario: AG-010 Writing a denylisted term is blocked
- **GIVEN** the local denylist contains the fictional term "Acme Payroll Ltd"
- **WHEN** the agent writes a file containing "Acme Payroll Ltd"
- **THEN** the write is blocked without echoing the matched term into any repository file
- **TAGS** @app

#### Scenario: AG-011 Denylisted term in a pull request fails CI
- **GIVEN** the CI denylist secret contains the fictional term "Acme Payroll Ltd"
- **WHEN** a pull request diff contains that term
- **THEN** the sensitive-terms check fails
- **TAGS** @app
