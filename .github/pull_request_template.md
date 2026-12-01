## OpenSpec change
<!-- e.g. openspec/changes/add-travel-expense-report — tasks 4.1, 4.2; scenarios ER-008..ER-011 -->

## What changes
<!-- short, for a reviewer who did not follow the work -->

## How to verify
<!-- steps on a phone and on desktop, offline if relevant; preview link; screenshots -->

## Checklist
- [ ] Scenarios covered by acceptance tests, seen failing first
- [ ] `pnpm check` green locally
- [ ] Works on phone and offline (or the spec says why not)
- [ ] No user-facing literal strings; `en` and `it` updated
- [ ] DB migrations: none / included and reviewed
- [ ] New dependencies: none / approved in the change design
- [ ] Sensitive areas (auth, permissions, templates, delivery, CI, governance): no / yes, which
- [ ] No real personal or company data

## Risks and rollback
