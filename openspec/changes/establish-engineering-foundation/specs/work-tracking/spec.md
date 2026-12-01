# Spec Delta

## Purpose

Mirrors approved OpenSpec changes into the repository's GitHub issues and milestones, so that epics, tasks, scenarios and release trains can be followed from anywhere, including a phone.

## ADDED Requirements

### Requirement: Approved change becomes an epic with task issues
When a change is merged to main, an epic issue SHALL be created for it with one sub-issue per task of its tasks file; the change files remain the source of truth.

#### Scenario: WT-001 Epic and tasks created on approval
- **GIVEN** change "add-travel-expense-report" with 14 tasks is merged to main
- **WHEN** the tracking sync runs
- **THEN** an issue "[epic] add-travel-expense-report" exists with label "epic" and one "capability:<name>" label per capability of the change
- **AND** it has 14 sub-issues labelled "task", titled with the task number and text
- **TAGS** @app

#### Scenario: WT-002 Sync is idempotent
- **GIVEN** the epic and its sub-issues already exist
- **WHEN** the tracking sync runs again without changes
- **THEN** no issue is created, edited or closed
- **TAGS** @app

#### Scenario: WT-003 Edited and removed tasks
- **GIVEN** task "4.2" is reworded and task "6.2" is removed from the tasks file
- **WHEN** the tracking sync runs
- **THEN** the sub-issue of "4.2" has the new title
- **AND** the sub-issue of "6.2" is closed as "not planned"
- **TAGS** @app

#### Scenario: WT-004 Proposed change is visible before approval
- **GIVEN** a pull request adds change "add-leave-requests"
- **WHEN** the tracking sync runs for the pull request
- **THEN** a draft epic "[epic] add-leave-requests" exists with label "status:proposed" linking the pull request
- **AND** no task sub-issues exist until the change is merged
- **TAGS** @app

### Requirement: Progress follows the repository
Checked tasks on main SHALL close their sub-issues; the epic SHALL show tasks done and scenarios passing, and SHALL close when the change is archived.

#### Scenario: WT-005 Checked task closes its issue
- **GIVEN** a pull request checks task "3.1" and is merged
- **WHEN** the tracking sync runs
- **THEN** the sub-issue of "3.1" is closed as "completed"
- **TAGS** @app

#### Scenario: WT-006 Scenario progress on the epic
- **GIVEN** the change has 38 scenarios and the last L2 passed 21 of them
- **WHEN** L2 completes
- **THEN** the epic shows "Scenarios passing: 21/38" with a link to the report
- **TAGS** @app

#### Scenario: WT-007 Archiving closes the epic
- **WHEN** the change is archived on main
- **THEN** its epic is closed as "completed"
- **TAGS** @app

### Requirement: Implementation pull requests reference a task
Every pull request of type "feat", "fix", "perf" or "refactor" SHALL reference the task issue it implements.

#### Scenario: WT-008 Missing task reference blocks the merge
- **GIVEN** a pull request "feat(expense-reports): add mileage" without an issue reference
- **WHEN** L1 runs
- **THEN** the check fails asking for "Closes #<task issue>"
- **TAGS** @app

### Requirement: Release trains as milestones
Each release train SHALL be a milestone; issues closed by pull requests included in a train SHALL be assigned to its milestone, which closes when the train reaches stable.

#### Scenario: WT-009 Closed task joins the train milestone
- **GIVEN** milestone "Train 0.4" is open
- **WHEN** a pull request closing task issue "#42" is included in "v0.4.0-beta.1"
- **THEN** "#42" belongs to milestone "Train 0.4"
- **AND** the milestone closes when "v0.4.0" is released
- **TAGS** @app
