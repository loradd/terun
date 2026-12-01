# Rules for AI agents (and a reminder for humans)

Read first: `docs/architecture.md`, `docs/process.md`, `openspec/config.yaml`, the change you work on.
Everything in the repository is written in **English**. The repository is **public**.

## Mandatory workflow
1. Work only on an approved OpenSpec change (merged under `openspec/changes/`). If none exists,
   propose one (`/openspec-propose`) and stop until a human merges it.
2. ATDD: generate the acceptance tests from the change's scenarios first and see them fail; then implement.
3. One task per small PR (< 400 changed lines excluding generated code), Conventional Commit title.
4. Run `pnpm check` before every commit and report the real result. The stop hook runs it too.
5. Archive the change only when all its scenarios pass on main.

## Not allowed without an approved change that says so
- Adding, removing or major-upgrading a dependency (and registering a library in the architecture rules).
- Changing the database schema or writing migrations.
- Touching authentication, authorization, hierarchy/approvers, email delivery or templates.
- Introducing patterns, libraries or folders not foreseen by `docs/architecture.md`.

## Never allowed (enforced by hooks and CI, see `governance/`)
- Editing protected paths: `governance/`, `.claude/`, `.agents/`, `.github/`, `CLAUDE.md`, `AGENTS.md`,
  `openspec/config.yaml`, `lefthook.yml`. Propose the change to a human instead.
- Pushing to `main`, force pushing, merging or approving PRs, skipping hooks (`--no-verify`), disabling hooks.
- Disabling, skipping or weakening tests, checks or thresholds to get green.
- `prisma db push`; `any` or `@ts-ignore` without a justified comment.
- Real personal or company data anywhere in the repository: names, emails, addresses, customers,
  suppliers, rates, internal documents. Use fictional data (`E1`, `M1`, `example.test`).
- Inventing business rules: if the specs do not say it, ask.

## Conventions
- Hexagonal: business logic only in `packages/domain`, pure and tested; libraries only in their adapter.
- Every feature works on a phone and offline; every user-facing text is a message key.
- Money in integer minor units; calendar dates `YYYY-MM-DD`; user time zones.
- Every state transition writes an audit entry.
