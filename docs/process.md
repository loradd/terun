# Development process — human over the loop

> Status: **PROPOSED**. Decisions: `openspec/changes/establish-engineering-foundation/design.md` (D5–D9).

Agents may write most of the code. **Decisions and what reaches `main` stay human.**
Humans do not run every step: they approve at the gates below and can stop the work at any time.

## 1. Spec-driven flow (OpenSpec + ATDD)

```
 explore ─▶ propose ──[G1 human]──▶ apply (ATDD) ──[G2 CI]──▶ PR ──[G3 human]──▶ merge ─▶ L2 ─▶ release
                                                                                  └─▶ archive when all scenarios pass
```

| Step | Who | Output | Gate |
|------|-----|--------|------|
| Explore | human + agent | shared understanding (`/openspec-explore`) | — |
| Propose | agent or human | `openspec/changes/<id>/`: `proposal.md`, `specs/**` with GIVEN/WHEN/THEN scenarios, `design.md` with decisions and alternatives, `tasks.md` | **G1**: a human approves the *spec PR* (only `openspec/` files, plus removals from `packages/acceptance/implemented.json` for scenarios the change modifies or removes — SA-012). Merged = approved. |
| Apply | agent | 1) acceptance tests generated from the scenarios, seen failing; 2) implementation, task by task, small PRs | **G2**: all L0/L1 checks green |
| Review | human | reviewed and squash-merged PR | **G3**: human approval, code owners on protected paths |
| Archive | agent | `openspec archive <id>` once every scenario passes on main; specs move to `openspec/specs/` | archive check (SA-007) |

Rules of thumb:
- **No code without an approved change.** A bug fix that changes behaviour adds or modifies a scenario first.
- **Decisions go in `design.md`** of the change that needs them, with alternatives. No standalone ADRs:
  the archive of changes is the decision log, and `docs/architecture.md` is the single living summary.
- **Scenarios are tests.** Each has a stable ID and tags (`@domain`, `@app`, `@api`, `@ui`, `@offline`, `@i18n`).
  `@ui` runs on phone and desktop viewports; `@offline` also runs with the network disabled.
- **Mobile, offline and i18n are part of every change**, not follow-ups.

## 2. Pipelines

| Level | When | Scope |
|-------|------|-------|
| L0 | every commit, and before an agent finishes its turn | seconds: format, lint, typecheck, architecture, unit, spec validation, secrets, commit lint, sensitive terms |
| L1 | every push to a PR/MR branch | full checks, incremental mutation, acceptance on touched scenarios, security, compatibility |
| L2 | every merge to main | deep: full mutation, full acceptance in all locales, a11y, mobile performance, image scan, SBOM, DAST, load smoke → **release** |
| L3 | nightly / weekly | full DAST, uncached mutation, flaky tests, Scorecard, Renovate |

Exact checks and thresholds: capability `quality-gates`. Everything runs on GitHub Actions (free for public repositories).

## 2a. Commits and release train

- Squash merges; the PR title is the commit, linted as a Conventional Commit. Scope = capability name
  (e.g. `feat(expense-reports): add mileage`) or `ci`, `deps`, `governance`, `release`, `docs`, `repo`.
- Channels: **alpha** (every green L2 on `main`, auto-deployed) → **beta** (train cut every 2 weeks, human-approved)
  → **stable** (after 7 days on beta without `release-blocker`, human-approved; production deploy approved separately).
  Only commits that also passed the **nightly** checks can go to beta or stable.
- Unfinished capabilities live on `main` behind expiring **feature flags**, so the train never waits for a feature.
- Built once, promoted by image digest. Hotfix: main first, then cherry-pick PR to the channel.
- Details: capability `release-management`.

## 2b. Tracking

OpenSpec is the source of truth; the repository's GitHub issues mirror it: one **epic** issue per change, one
**task** sub-issue per task, one **milestone** per release train. Implementation PRs reference their task (`Closes #N`).
Details: capability `work-tracking`.

## 2c. Working from a phone

- Agents work in cloud sessions and follow their PRs (fixing failing checks); they never merge.
- Every client PR has a **preview URL** (the app running in the browser with in-memory adapters and fictional data)
  and one summary comment with checks, report links and phone/desktop screenshots.
- Humans review, approve and merge in the GitHub app. Rule changes happen only in a separate, human-unlocked environment.
- Details: capability `mobile-development-workflow`.

## 3. Human control (and what agents cannot do)

See capability `agent-governance` and `CLAUDE.md`. In short:
- `main` is protected: PR required, squash only, required checks, code-owner review on protected paths,
  no bypass, no force push. Agents push only to their own branches and never approve or merge.
- Rule files (`governance/`, `.claude/`, `.github/`, `CLAUDE.md`, `openspec/config.yaml`, agent skills) are
  protected: agents are blocked locally and CI requires a code owner. CI evaluates PRs with the **target
  branch's** rules, and thresholds only go up.
- Deploying a release to production needs human approval.

## 4. Definition of Done

- [ ] Every scenario of the change passes at every tagged level (phone, desktop, offline, each locale)
- [ ] L1 and L2 green; no threshold lowered
- [ ] Migrations reviewed; reversible or justified
- [ ] Audit entries for every state transition
- [ ] No user-facing literal strings; `en` and `it` complete
- [ ] `docs/architecture.md` updated if the architecture changed
- [ ] Human approval of the PR; change archived after the last PR

## 5. Public repository hygiene

The repository is public. Only fictional data in code, specs, tests and seeds (people `E1`, `M1`, `A1`,
`example.test` addresses, invented places and amounts). Real names, emails, customers, suppliers,
rates or internal documents never enter the repository. A sensitive-terms denylist is kept **outside**
the repository (`.git/info/sensitive-terms` locally, a CI secret remotely) and is checked on L0 and L1.

## 6. Environments

| Environment | Purpose | Data | Email |
|-------------|---------|------|-------|
| local | development; Docker Compose: Postgres, Zitadel, Mailpit, MinIO | fictional seeds | Mailpit |
| preview (optional) | one per PR, for human verification on a phone | fictional seeds | Mailpit |
| production | released versions, deployed after human approval | real | real provider |
