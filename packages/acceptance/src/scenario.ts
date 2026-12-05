// SPDX-License-Identifier: AGPL-3.0-only
// Pure functions: OpenSpec scenario text → validated scenario → Gherkin feature.
// Rules come from openspec/config.yaml and capability `spec-driven-acceptance`.

export const ALLOWED_TAGS = ['@domain', '@app', '@api', '@ui', '@offline', '@i18n'] as const;

const KEYWORDS: Record<string, Step['keyword']> = {
  GIVEN: 'Given',
  WHEN: 'When',
  THEN: 'Then',
  AND: 'And',
  BUT: 'But',
};
const ID = /^([A-Z][A-Z0-9]*-\d{3,})\s+(.+)$/;
const STEP = /^-\s+\*\*([A-Z]+)\*\*\s*(.*)$/;

export interface Step {
  readonly keyword: 'Given' | 'When' | 'Then' | 'And' | 'But';
  readonly text: string;
}

export interface Scenario {
  readonly capability: string;
  readonly requirement: string;
  /** Stable identifier such as "ER-008", or null when the title has none. */
  readonly id: string | null;
  readonly title: string;
  readonly name: string;
  readonly steps: readonly Step[];
  /** Tags from the TAGS step, or null when the scenario has no TAGS step. */
  readonly tags: readonly string[] | null;
  /** Step keywords that are not part of the grammar. */
  readonly unknownKeywords: readonly string[];
  /** Non-empty lines that are not a step: never dropped silently, reported by validate. */
  readonly unrecognizedLines: readonly string[];
  /** Number of TAGS steps (exactly one is allowed). */
  readonly tagLines: number;
}

/** Identifies a requirement across capabilities (a requirement name is unique only within its capability). */
export const requirementKey = (capability: string, requirement: string): string =>
  JSON.stringify([capability, requirement]);

/** A delta of an active change: the requirement it touches (`requirementKey`), its full text (change included)
 * and the ids of its scenarios. */
export interface ChangeDelta {
  readonly change: string;
  readonly operation: string;
  readonly capability: string;
  readonly requirement: string;
  readonly text: string;
  readonly scenarioIds: readonly string[];
}

export function parseScenario(
  capability: string,
  requirement: string,
  source: { readonly name: string; readonly rawText: string },
): Scenario {
  const match = ID.exec(source.name.trim());
  const steps: Step[] = [];
  const unknownKeywords: string[] = [];
  const unrecognizedLines: string[] = [];
  let tags: string[] | null = null;
  let tagLines = 0;
  for (const line of source.rawText.split('\n')) {
    if (line.trim() === '') continue;
    const step = STEP.exec(line.trim());
    if (!step) {
      unrecognizedLines.push(line.trim());
      continue;
    }
    const [, word = '', text = ''] = step;
    if (word === 'TAGS') {
      tagLines++;
      tags = text.split(/\s+/).filter((t) => t.length > 0);
      continue;
    }
    const keyword = KEYWORDS[word];
    if (keyword) steps.push({ keyword, text: text.trim() });
    else unknownKeywords.push(word);
  }
  return {
    capability,
    requirement,
    id: match?.[1] ?? null,
    title: match?.[2] ?? source.name.trim(),
    name: source.name.trim(),
    steps,
    tags,
    unknownKeywords,
    unrecognizedLines,
    tagLines,
  };
}

/** Returns one human-readable error per violation; an empty list means the scenarios are valid. */
export function validate(scenarios: readonly Scenario[]): string[] {
  const errors: string[] = [];
  const seen = new Map<string, Scenario>();
  for (const s of scenarios) {
    const where = `${s.capability} › "${s.name}"`;
    if (s.id === null) {
      errors.push(`${where}: the title must start with a stable identifier such as "ER-001".`);
    } else {
      const key = `${s.capability}/${s.id}`;
      const first = seen.get(key);
      if (first) errors.push(`${s.capability}: identifier ${s.id} is used twice: "${first.name}" and "${s.name}".`);
      else seen.set(key, s);
    }
    if (s.tags === null || s.tags.length === 0) {
      errors.push(`${where}: missing TAGS step listing at least one of ${ALLOWED_TAGS.join(', ')}.`);
    } else {
      const unknown = s.tags.filter((t) => !(ALLOWED_TAGS as readonly string[]).includes(t));
      if (unknown.length > 0) {
        errors.push(`${where}: unknown tag(s) ${unknown.join(', ')}; allowed: ${ALLOWED_TAGS.join(', ')}.`);
      }
    }
    if (s.tagLines > 1) errors.push(`${where}: more than one TAGS step; use a single TAGS step.`);
    for (const line of s.unrecognizedLines) {
      errors.push(`${where}: unrecognized line "${line}"; every line must be "- **KEYWORD** text" with an upper-case keyword.`);
    }
    if (s.unknownKeywords.length > 0) {
      errors.push(`${where}: unknown step keyword(s) ${s.unknownKeywords.join(', ')}; use GIVEN, WHEN, THEN, AND, BUT.`);
    }
    if (!s.steps.some((st) => st.keyword === 'Given' || st.keyword === 'When')) {
      errors.push(`${where}: needs a GIVEN or WHEN step.`);
    }
    if (!s.steps.some((st) => st.keyword === 'Then')) {
      errors.push(`${where}: needs a THEN step.`);
    }
  }
  return errors;
}

/** Renders the scenarios of one capability as a Gherkin feature. */
export function toFeature(capability: string, scenarios: readonly Scenario[]): string {
  const lines = [
    '# Generated from OpenSpec scenarios. Do not edit: change the spec instead.',
    `@capability:${capability}`,
    `Feature: ${capability}`,
  ];
  let requirement = '';
  for (const s of scenarios) {
    lines.push('');
    if (s.requirement !== requirement) {
      requirement = s.requirement;
      lines.push(`  # Requirement: ${requirement}`);
    }
    lines.push(`  ${[`@${s.id ?? 'NO-ID'}`, ...(s.tags ?? [])].join(' ')}`);
    lines.push(`  Scenario: ${s.name}`);
    for (const step of s.steps) lines.push(`    ${step.keyword} ${step.text}`);
  }
  lines.push('');
  return lines.join('\n');
}
