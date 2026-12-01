# Spec Delta

## Purpose

Keeps the mobile-first interface consistent, accessible and stable: one design system, every screen state handled, and visual changes made visible before merge.

## ADDED Requirements

### Requirement: One design system
Screens SHALL use only design-system components and tokens; raw colors, spacing values and native controls outside the design system SHALL fail lint.

#### Scenario: UI-001 Raw color fails lint
- **GIVEN** a screen styled with color "#ff0000"
- **WHEN** the lint check runs
- **THEN** it fails asking for a design token
- **TAGS** @app

### Requirement: Every screen handles every state
Each screen SHALL render loading, empty, error, offline and populated states, each with a catalogued story on phone and desktop viewports.

#### Scenario: UI-002 Missing offline state fails the build
- **GIVEN** screen "ApprovalQueue" has no offline story
- **WHEN** the component catalogue check runs
- **THEN** it fails naming the screen and the missing state
- **TAGS** @app

### Requirement: Visual changes are reviewed
Every catalogued story SHALL be compared visually with the target branch; differences SHALL be shown in the pull request and SHALL require explicit acceptance by a human.

#### Scenario: UI-003 Unexpected visual change
- **GIVEN** a pull request changes the spacing of the expense list
- **WHEN** L1 runs
- **THEN** the summary comment shows before and after images on a phone viewport
- **AND** the visual check stays pending until a human accepts the change
- **TAGS** @app

### Requirement: Accessibility from the first line
Accessibility lint rules SHALL run on every change, and every story SHALL pass an automated accessibility audit.

#### Scenario: UI-004 Icon button without label fails
- **GIVEN** an icon-only button without an accessible name
- **WHEN** the lint check runs
- **THEN** it fails naming the component
- **TAGS** @app
