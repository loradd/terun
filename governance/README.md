# Governance

Rules that keep humans in control. Everything under this folder is **protected**: agents are
blocked from changing it locally, and CI requires a code owner for any change.

| File | Purpose |
|------|---------|
| `protected-paths.json` | Paths agents cannot modify (rules, agent configuration, pipelines, root `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `.nvmrc`, `.git/hooks`, `.git/config`); unlock variable; denylist location |
| `agent-guard/core.mjs` | Pure decision logic (design D19): protected paths, file-changing commands, fixed denylist, sensitive terms |
| `agent-guard/shell.mjs` | Shell lexer: splits a command into simple commands, words, redirections and heredoc text |
| `agent-guard/pre-tool-use.mjs` | Claude Code `PreToolUse` hook (exit 2 = blocked) |
| `agent-guard/stop-check.mjs` | Claude Code `Stop` hook: the agent cannot finish while `pnpm check` fails |
| `commit-scopes.mjs` | Allowed commit scopes: capability folders under `openspec/` plus `ci`, `deps`, `governance`, `release`, `docs`, `repo` |
| `commitlint.config.mjs` | Conventional Commits rules for commit messages and PR titles (`pnpm commit:lint`) |
| `../lefthook.yml` | Git hooks (L0): pre-commit spec validation, governance tests, sensitive terms, gitleaks if installed; commit-msg lint |
| `sensitive-scan.mjs` | Scans added diff lines for denylisted terms (L0 staged, L1 against the base branch) |
| `mutation/` | StrykerJS (vitest runner) over every workspace package's `src/` (tests excluded); break threshold 80%. `pnpm mutation` (full: L2/L3 nightly), `pnpm mutation:changed [base]` (only source files changed against `base`, default `origin/main`: L1) |
| `architecture/` | (next) dependency-cruiser and ArchUnitTS rules R1–R12 |

## Changing a rule (humans only)
1. Start the agent session with `TERUN_GOVERNANCE_UNLOCK=1` set in its environment, or edit by hand.
   An agent cannot set this variable for its own process.
2. Open a PR; a code owner must approve it. CI evaluates it with the rules of the target branch.

## Sensitive terms (public repository)
Keep real names, companies, customers, suppliers and addresses in `.git/info/sensitive-terms`
(one per line, never committed; in a git worktree the file of the main checkout is used) and in the CI secret `TERUN_SENSITIVE_TERMS`. Matches are reported
by file and line only.

## What the local guard does (design D19)
The local guard only prevents accidents and well-meant shortcuts; **everything not listed here is allowed**.
The guarantees are server-side: required checks without bypass, CI with the target branch's rules, code owners.

| Rule | Blocked |
|------|---------|
| Protected paths (unless unlocked) | Write/Edit of a protected path; shell redirections into one; file-changing commands targeting one: `rm`, `rmdir`, `unlink`, `shred`, `chmod`, `chown` and `git checkout|restore|rm|mv` (also a directory containing one or an ancestor of the root, e.g. `rm -rf .`, `rm -rf ..`; globs and braces resolved against the working directory, e.g. `rm -rf *`; git: every operand, relative to `-C`, `:/` from the root, pathspec globs), `mv` (sources and destination), `cp`/`ln`/`install` (destination, files created inside it, whole destination when recursive), `tee`, `touch`, `mkdir`, `truncate`, `sed -i`, `dd of=` |
| Hooks | `--no-verify` (and its abbreviations, e.g. `--no-veri`), `git commit -n`, `core.hooksPath` (`git -c`, `git config`), `LEFTHOOK=0|false`, `LEFTHOOK_SKIP`, `LEFTHOOK_EXCLUDE`, `HUSKY=0`, `lefthook uninstall`, writing Claude Code settings outside the repository |
| Unlock | setting `TERUN_GOVERNANCE_UNLOCK` (only a human starts an unlocked session) |
| Push | force (`--force*` and abbreviations, `-f`, `+refspec`), `--all`/`--mirror` (and abbreviations), no explicit destination, destination `main`, `master`, `beta`, `stable` |
| GitHub | `gh pr merge|review`; `gh ruleset|secret|variable` changes; `gh repo edit|delete|rename|archive|unarchive|deploy-key`; `gh auth` other than `status`; non-GET `gh api` calls on merges, reviews, auto-merge, repository settings, branch protection, rulesets, collaborators, environments, hooks, Actions permissions, secrets; GraphQL mutations that merge, review or change protections; HTTP clients (`curl`, `wget`, `http`, `xh`) sending credentials to `api.github.com` (`Authorization:` header, `--header=`, `-u`, `--user=`, `-u<credentials>`, `gh auth token`, `$GH_TOKEN`) |
| Sensitive terms | written content or commands containing a denylisted term (term not shown) |

The shell lexer (`agent-guard/shell.mjs`) splits a command line into simple commands (also inside `$(...)`, `bash -c`,
`eval` and heredocs fed to a shell), so only command words, redirection targets and operands of the commands above
are read as paths. Text is never a path: commit messages, option values, heredoc bodies and code given to
interpreters (`node -e`, `python3 - <<EOF`) may mention protected paths. The stop hook keeps the agent working while
`pnpm check` fails (one retry, then the failure is reported).

## Limits
Accepted by design (D19): a local check of command text is not a security boundary.
Globs are judged conservatively: a glob with an ancestor prefix (`rm -rf ../other-*/dist`) or one that can match a protected directory (`rm -rf */dist`) is blocked; brace expansion beyond 256 words per word or 4096 words per command line is blocked; a brace word with a quoted or escaped `{`, `}` or `,` is blocked (e.g. `rm -f "a,b".{log,tmp}`). Index-only git commands are exempt only with known options, so `git restore --staged --source HEAD x`, `git restore --staged -sHEAD x` and `git restore --staged --no-worktree x` are blocked when they name a protected path.
Known gaps: paths built from variables (`F=governance/x; rm "$F"`), scripts written to an unprotected file and then run, interpreters and tools that write files on their own (`node -e`, `perl -i`/`-pi`, `rsync`, `git clean`, `find -delete`, formatters writing in place such as `prettier --write`, package managers writing the root `package.json`), GitHub calls whose content the guard cannot read (`gh api graphql -F query=@file`, `gh api --input file`), credentials passed in other forms (`-H @file`, `--netrc`, `-K` config files), git commands that rewrite the work tree or configuration in other ways (`git reset --hard`, `git am`, `patch`, `--work-tree`, `GIT_CONFIG_COUNT`/`GIT_CONFIG_KEY_n` disabling hooks), case variants of protected paths on case-insensitive file systems (`GOVERNANCE/x` on macOS), options of index-only git commands given through variables or substitutions (`X=-W; git restore --staged $X governance`, `$(echo -W)`), git aliases (`git -c alias.x=restore x governance`), `cd -`, `cd --`, `cd -P`, bare `cd` and `~`, glob forms the guard does not model (`[^x]`, POSIX classes, sequence braces `{d..f}`, `$'...'`, extglob), more credential forms (combined short flags such as `-su me:tok`, `https://user:tok@host`, `wget --http-user`/`--http-password`, `http -a`/`--auth`, `xh -a`), and git worktrees, whose hooks live outside the worktree.
Changes made by any of these routes still appear in the pull request diff, where code owners and CI with the target branch's rules apply.
