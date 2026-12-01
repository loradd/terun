# @terun/acceptance

Turns OpenSpec scenarios into executable acceptance tests (capability `spec-driven-acceptance`, task 1.1).

- `src/scenario.ts` — pure: parse a scenario, validate the rules (stable unique id per capability, known
  step keywords, GIVEN/WHEN + THEN, a TAGS step with known levels), render Gherkin.
- `src/openspec.ts` — reads main specs and active changes through the OpenSpec CLI (its parser is the source of truth).
- `src/generate.ts` — `pnpm generate` writes `features/generated/<capability>.feature` (git-ignored);
  `--check` only validates. Run by `pnpm test`, hence by `pnpm check` and CI.

Next (still task 1.1): Cucumber runner for `@domain`/`@app`/`@api` with strict undefined steps (SA-004),
Playwright runner for `@ui`/`@offline` on phone and desktop viewports (SA-005, SA-006).

Known limits (from the independent review of PR #64): step order (THEN before GIVEN) is not checked; when two
active changes touch the same requirement the last one listed by OpenSpec wins; RENAMED deltas fail loudly until
supported; one CLI process per spec/change (≈0.2 s each) — watch the pre-commit time as specs grow.

Rules for agents: never edit generated features; change the spec. Step text is the contract: step definitions
match it exactly.
