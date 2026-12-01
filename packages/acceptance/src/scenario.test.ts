// SPDX-License-Identifier: AGPL-3.0-only
import { describe, expect, it } from 'vitest';
import { parseScenario, toFeature, validate, type Scenario } from './scenario.ts';

const raw = [
  '- **GIVEN** employee "E1" has a draft report for "2026-10"',
  '- **AND** "M1" is the direct manager of "E1"',
  '- **WHEN** "E1" submits the report',
  '- **THEN** the report status is "submitted"',
  '- **TAGS** @app @ui @offline',
].join('\n');

const scenario = (name: string, rawText: string, capability = 'expense-reports'): Scenario =>
  parseScenario(capability, 'Submit expense report', { name, rawText });

describe('parseScenario', () => {
  it('extracts id, title, steps and tags', () => {
    const s = scenario('ER-008 Submit a complete report', raw);
    expect(s.id).toBe('ER-008');
    expect(s.title).toBe('Submit a complete report');
    expect(s.tags).toEqual(['@app', '@ui', '@offline']);
    expect(s.steps).toEqual([
      { keyword: 'Given', text: 'employee "E1" has a draft report for "2026-10"' },
      { keyword: 'And', text: '"M1" is the direct manager of "E1"' },
      { keyword: 'When', text: '"E1" submits the report' },
      { keyword: 'Then', text: 'the report status is "submitted"' },
    ]);
  });

  it('does not read text such as "approve@subtree" in steps as tags', () => {
    const s = scenario('AC-001 Scopes', '- **GIVEN** role grants "expense-report:approve@subtree"\n- **THEN** ok\n- **TAGS** @domain');
    expect(s.tags).toEqual(['@domain']);
  });
});

describe('validate', () => {
  it('accepts well-formed scenarios', () => {
    expect(validate([scenario('ER-008 Submit', raw)])).toEqual([]);
  });

  it('SA-002 rejects a duplicate identifier within a capability, naming both scenarios', () => {
    const errors = validate([scenario('ER-001 First', raw), scenario('ER-001 Second', raw)]);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/ER-001/);
    expect(errors[0]).toMatch(/First/);
    expect(errors[0]).toMatch(/Second/);
  });

  it('allows the same identifier in different capabilities', () => {
    expect(validate([scenario('XX-001 A', raw, 'cap-a'), scenario('XX-001 B', raw, 'cap-b')])).toEqual([]);
  });

  it('SA-003 rejects an unknown tag, listing the allowed tags', () => {
    const errors = validate([scenario('ER-002 Smoke', raw.replace('@offline', '@smoke'))]);
    expect(errors[0]).toMatch(/@smoke/);
    expect(errors[0]).toMatch(/@domain, @app, @api, @ui, @offline, @i18n/);
  });

  it('rejects a scenario without a TAGS step', () => {
    const errors = validate([scenario('AB-004 Untagged', raw.split('\n').slice(0, 4).join('\n'))]);
    expect(errors[0]).toMatch(/AB-004.*TAGS/);
  });

  it('rejects a title without a stable identifier', () => {
    expect(validate([scenario('Submit a report', raw)])[0]).toMatch(/identifier/);
  });

  it('rejects a scenario without trigger or outcome', () => {
    const errors = validate([scenario('ER-009 No outcome', '- **GIVEN** x\n- **WHEN** y\n- **TAGS** @app')]);
    expect(errors[0]).toMatch(/THEN/);
  });

  it('rejects lines it cannot read instead of dropping them silently', () => {
    const errors = validate([
      scenario('ER-011 Lowercase', '- **Given** x\n- **WHEN** y\n- **THEN** z\n- **TAGS** @app'),
    ]);
    expect(errors[0]).toMatch(/ER-011.*unrecognized line.*Given/);
  });

  it('rejects continuation lines of a step', () => {
    const errors = validate([
      scenario('ER-012 Wrapped', '- **WHEN** a long\n  continued step\n- **THEN** z\n- **TAGS** @app'),
    ]);
    expect(errors[0]).toMatch(/unrecognized line.*continued step/);
  });

  it('rejects more than one TAGS step', () => {
    const errors = validate([scenario('ER-013 Two tags', '- **WHEN** y\n- **THEN** z\n- **TAGS** @smoke\n- **TAGS** @app')]);
    expect(errors.join('\n')).toMatch(/ER-013.*more than one TAGS/);
  });

  it('rejects an unknown step keyword', () => {
    const errors = validate([scenario('ER-010 Odd', '- **GIVEN** x\n- **SO** y\n- **THEN** z\n- **TAGS** @app')]);
    expect(errors[0]).toMatch(/SO/);
  });
});

describe('toFeature', () => {
  it('renders one Gherkin feature per capability with id and level tags', () => {
    const feature = toFeature('expense-reports', [scenario('ER-008 Submit a complete report', raw)]);
    expect(feature).toBe(
      [
        '# Generated from OpenSpec scenarios. Do not edit: change the spec instead.',
        '@capability:expense-reports',
        'Feature: expense-reports',
        '',
        '  # Requirement: Submit expense report',
        '  @ER-008 @app @ui @offline',
        '  Scenario: ER-008 Submit a complete report',
        '    Given employee "E1" has a draft report for "2026-10"',
        '    And "M1" is the direct manager of "E1"',
        '    When "E1" submits the report',
        '    Then the report status is "submitted"',
        '',
      ].join('\n'),
    );
  });
});
