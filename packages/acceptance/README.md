# @terun/acceptance

Turns OpenSpec scenarios into executable acceptance tests (capability `spec-driven-acceptance`, task 1.1).

- `src/scenario.ts` — pure: parse a scenario, validate the rules (stable unique id per capability, known
  step keywords, GIVEN/WHEN + THEN, a TAGS step with known levels), render Gherkin.
- `src/openspec.ts` — reads main specs and active changes through the OpenSpec CLI (its parser is the source of truth).
- `src/generate-command.ts` + `src/generate.ts` — `pnpm generate` writes `features/generated/<capability>.feature`
  (git-ignored); `--check` only validates. Run by `pnpm test`, hence by `pnpm check` and CI.

- `src/run.ts` — Cucumber adapter: `checkFeatures` (every generated feature must be valid Gherkin, dry run) and
  `runImplemented` (strict run of the scenarios listed in `implemented.json`; an undefined step fails, SA-004).
- `src/acceptance-command.ts` + `src/acceptance.ts` — `pnpm acceptance`: validates `implemented.json`, runs both after
  generation and prints the Cucumber summary; also part of `pnpm test`. Step modules must be named `*.steps.ts|mjs`.
- `implemented.json` — ratchet of scenario ids whose behaviour exists. Add an id when its feature lands;
  never remove one without a reviewed spec change. Step definitions live in `steps/`.
- `src/ratchet.ts` (pure) + `src/ratchet-command.ts` + `src/check-ratchet.ts` —
  `pnpm ratchet --target <checkout> --pull-request <checkout>` (task 3.4, SA-011, SA-012): fails when the pull request
  removes an id listed on the target branch, unless it changes that scenario (steps, title, tags, requirement or
  capability) or removes it **in a change**: a delta that the pull request adds or edits must touch the scenario's
  requirement or hold its id in the same capability (a renamed requirement), so an edit in `openspec/specs/`, a deleted change folder or an
  archive without sync justify nothing, even when another, unchanged change touches the same requirement. CI must run it **from
  the target branch** (its rule and its OpenSpec CLI read both checkouts, which need no `node_modules`) and on the pull
  request's **merge ref** (a stale base could justify a removal). Known gaps, left to review: RENAMED deltas are not
  supported yet and fail the check with a message; ids are global, so changing an id's scenario in one capability
  justifies removing it; deleting the change that holds a scenario passes when the same pull request also edits another
  delta on that requirement (or renames that delta's change folder).

Next (still task 1.1): Playwright runner for `@ui`/`@offline` on phone and desktop viewports (SA-005, SA-006),
once the web app exists.

Known limits (from the independent review of PR #64): step order (THEN before GIVEN) is not checked; when two
active changes touch the same requirement the last one by name wins; RENAMED deltas fail loudly until
supported; one CLI process per spec/change (≈0.2 s each) — watch the pre-commit time as specs grow.

Rules for agents: never edit generated features; change the spec. Step text is the contract: step definitions
match it exactly.
