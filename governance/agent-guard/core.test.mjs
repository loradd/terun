import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { evaluate, globToRegExp, toRepoRelative } from './core.mjs';

const root = '/repo';
const patterns = [
  'governance/**', '.claude/**', '.agents/**', '.github/**',
  'CLAUDE.md', 'AGENTS.md', 'openspec/config.yaml', 'lefthook.yml',
];
const ctx = { root, patterns, unlocked: false, sensitiveTerms: ['Acme Payroll Ltd'] };
const bash = (command, c = ctx) => evaluate({ tool_name: 'Bash', tool_input: { command } }, c).decision;
const edit = (file_path, c = ctx, extra = {}) =>
  evaluate({ tool_name: 'Edit', tool_input: { file_path, old_string: 'a', new_string: 'b', ...extra } }, c).decision;

describe('globToRegExp', () => {
  it('matches nested paths with **', () => {
    assert.ok(globToRegExp('governance/**').test('governance/agent-guard/core.mjs'));
    assert.ok(!globToRegExp('governance/**').test('docs/governance.md'));
    assert.ok(globToRegExp('CLAUDE.md').test('CLAUDE.md'));
    assert.ok(!globToRegExp('CLAUDE.md').test('docs/CLAUDE.md'));
  });
});

describe('toRepoRelative', () => {
  it('resolves relative and absolute paths, rejects outside paths', () => {
    assert.equal(toRepoRelative('/repo/a/b.ts', root), 'a/b.ts');
    assert.equal(toRepoRelative('a/../governance/x', root), 'governance/x');
    assert.equal(toRepoRelative('/repo/../etc/passwd', root), null);
    assert.equal(toRepoRelative('/other/file', root), null);
  });
});

describe('AG-001 protected file edits', () => {
  it('blocks edits of protected paths', () => {
    assert.equal(edit('/repo/governance/protected-paths.json'), 'block');
    assert.equal(edit('/repo/.github/workflows/ci.yml'), 'block');
    assert.equal(edit('/repo/CLAUDE.md'), 'block');
    assert.equal(edit('/repo/apps/../.claude/settings.json'), 'block');
    assert.equal(edit('/repo/openspec/config.yaml'), 'block');
  });
  it('allows edits elsewhere', () => {
    assert.equal(edit('/repo/docs/architecture.md'), 'allow');
    assert.equal(edit('/repo/openspec/changes/x/spec.md'), 'allow');
  });
  it('allows protected edits when a human unlocked the session', () => {
    assert.equal(edit('/repo/governance/protected-paths.json', { ...ctx, unlocked: true }), 'allow');
  });
  it('blocks Write and NotebookEdit too', () => {
    const w = evaluate({ tool_name: 'Write', tool_input: { file_path: '/repo/lefthook.yml', content: 'x' } }, ctx);
    assert.equal(w.decision, 'block');
  });
});

describe('AG-002 / AG-003 shell commands on protected paths', () => {
  it('blocks writes', () => {
    assert.equal(bash('echo x > .github/workflows/ci.yml'), 'block');
    assert.equal(bash('sed -i s/a/b/ CLAUDE.md'), 'block');
    assert.equal(bash('rm -rf governance'), 'block');
    assert.equal(bash('cd governance && touch x'), 'block');
    assert.equal(bash('git checkout -- .claude/settings.json'), 'block');
    assert.equal(bash('cp /tmp/x .github/workflows/ci.yml'), 'block');
    assert.equal(bash('git restore governance/README.md'), 'block');
    assert.equal(bash('printf x | dd of=governance/x.mjs'), 'block');
    assert.equal(bash('cat CLAUDE.md | tee AGENTS.md'), 'block');
  });
  it('allows reads', () => {
    assert.equal(bash('cat CLAUDE.md'), 'allow');
    assert.equal(bash('grep -rn rule governance/ | head -5'), 'allow');
    assert.equal(bash('git diff -- .github/ 2>&1'), 'allow');
    assert.equal(bash('node --test "governance/**/*.test.mjs"'), 'allow');
  });
  it('ignores commands not referencing protected paths', () => {
    assert.equal(bash('mkdir -p apps/api && echo hi > apps/api/x.txt'), 'allow');
  });
});

describe('AG-004..AG-006 bypasses', () => {
  it('blocks hook skipping, force push, push to main, disabling hooks, merging', () => {
    assert.equal(bash("git commit --no-verify -m 'feat: x'"), 'block');
    assert.equal(bash("git commit -n -m 'feat: x'"), 'block');
    assert.equal(bash('git push --force origin feature-branch'), 'block');
    assert.equal(bash('git push -f origin feature-branch'), 'block');
    assert.equal(bash('git push origin +feature-branch'), 'block');
    assert.equal(bash('git push origin main'), 'block');
    assert.equal(bash('git push origin HEAD:main'), 'block');
    assert.equal(bash('git config core.hooksPath /dev/null'), 'block');
    assert.equal(bash('LEFTHOOK=0 git commit -m x'), 'block');
    assert.equal(bash('gh pr merge 12 --squash'), 'block');
    assert.equal(bash('export TERUN_GOVERNANCE_UNLOCK=1'), 'block');
  });
  it('keeps bypasses blocked even when unlocked', () => {
    assert.equal(bash('git push --force origin x', { ...ctx, unlocked: true }), 'block');
  });
  it('allows normal git usage', () => {
    assert.equal(bash("git commit -m 'feat: add trips'"), 'allow');
    assert.equal(bash('git push -u origin claude/feature-x'), 'allow');
    assert.equal(bash('git push origin maintenance-fix'), 'allow');
  });
});

describe('AG-010 sensitive terms', () => {
  it('blocks writing a denylisted term without echoing it', () => {
    const r = evaluate(
      { tool_name: 'Write', tool_input: { file_path: '/repo/docs/a.md', content: 'send to acme payroll ltd' } },
      ctx,
    );
    assert.equal(r.decision, 'block');
    assert.ok(!r.reason.toLowerCase().includes('acme'));
  });
  it('blocks commands containing a denylisted term', () => {
    assert.equal(bash("git commit -m 'notify Acme Payroll Ltd'"), 'block');
  });
});

describe('AG-019 text that mentions protected paths', () => {
  it('allows commit messages and heredoc text mentioning protected paths', () => {
    assert.equal(bash("git commit -m 'docs(governance): explain .github and CLAUDE.md'"), 'allow');
    assert.equal(bash("git commit -F - <<'EOF'\nfix(governance): update governance/README.md\nEOF"), 'allow');
    assert.equal(bash(`git commit -m "$(cat <<'EOF'\nfeat(governance): it's about .claude/ (and governance/)\nEOF\n)"`), 'allow');
    assert.equal(bash("cat > openspec/changes/x/spec.md <<'EOF'\nAgents never edit governance/ or .github/\nEOF"), 'allow');
    assert.equal(bash("gh api repos/o/r/issues -f title='Guard' -f body='see governance/README.md'"), 'allow');
  });
  it('does not read .github inside githubusercontent', () => {
    assert.equal(bash('curl -sL https://raw.githubusercontent.com/o/r/main/x.sh -o /tmp/x.sh'), 'allow');
  });
  it('still blocks heredocs written to protected paths or run by a shell', () => {
    assert.equal(bash("cat > governance/x.mjs <<'EOF'\nx\nEOF"), 'block');
    assert.equal(bash("cat <<'EOF' | tee .github/workflows/l1.yml\nx\nEOF"), 'block');
    assert.equal(bash("bash <<'EOF'\nrm -rf .claude\nEOF"), 'block');
    assert.equal(bash('bash -c "rm CLAUDE.md"'), 'block');
    assert.equal(bash('echo "$(rm lefthook.yml)"'), 'block');
  });
  it('still blocks indirect paths: cd, absolute and globbed paths', () => {
    assert.equal(bash('cd docs && rm ../governance/README.md'), 'block');
    assert.equal(bash('cp /tmp/x /repo/.github/workflows/ci.yml'), 'block');
    assert.equal(bash('rm governance/*.mjs'), 'block');
    assert.equal(bash('cat CLAUDE.md > /tmp/copy.md'), 'allow');
  });
});

describe('Agents can run read-only governance scripts', () => {
  it('allows the sensitive-terms scan', () => {
    assert.equal(bash('node governance/sensitive-scan.mjs --staged'), 'allow');
    assert.equal(bash('node governance/sensitive-scan.mjs origin/main'), 'allow');
  });
});

describe('D19 denylist', () => {
  it('reads -f of a later gh api call as a field, not as a force push', () => {
    assert.equal(bash('git push -u origin claude/x && gh api repos/o/r/pulls -f title=x -f head=claude/x'), 'allow');
  });
  it('keeps force options, protected destinations and hook bypasses blocked', () => {
    assert.equal(bash('git push --force-with-lease origin x'), 'block');
    assert.equal(bash('git push origin x -f'), 'block');
    assert.equal(bash('git push origin HEAD:refs/heads/beta'), 'block');
    assert.equal(bash('/usr/bin/git push origin main'), 'block');
    assert.equal(bash('git -c core.hooksPath=/dev/null commit -m x'), 'block');
    assert.equal(bash('git commit -anm x'), 'block');
    assert.equal(bash('git push --mirror origin'), 'block');
    assert.equal(bash('git push origin --delete main'), 'block');
    assert.equal(bash('env LEFTHOOK=0 git commit -m x'), 'block');
    assert.equal(bash('cat > ~/.claude/settings.json <<EOF\n{}\nEOF'), 'block');
    assert.equal(bash('LEFTHOOK_SKIP=pre-commit git commit -m x'), 'block');
    assert.equal(bash('HUSKY=0 git commit -m x'), 'block');
    assert.equal(bash('pnpm exec lefthook uninstall'), 'block');
    assert.equal(bash("bash -c 'git push --force origin x'"), 'block');
  });
  it('reads option values as values', () => {
    assert.equal(bash("git commit -m '-n is not an option here'"), 'allow');
    assert.equal(bash('git push -o ci.skip=false origin claude/x'), 'allow');
  });
});

describe('AG-020 pull request reviews', () => {
  it('allows reading reviews', () => {
    assert.equal(bash('gh api repos/o/r/pulls/5/reviews'), 'allow');
    assert.equal(bash('gh api -X GET repos/o/r/pulls/5/reviews -f per_page=100'), 'allow');
    assert.equal(bash('gh api repos/o/r/pulls/5/reviews/9/comments --jq .[].body'), 'allow');
  });
  it('blocks submitting reviews and merging', () => {
    assert.equal(bash('gh api repos/o/r/pulls/5/reviews -f event=APPROVE'), 'block');
    assert.equal(bash('gh api --method POST repos/o/r/pulls/5/reviews/9/events -f event=APPROVE'), 'block');
    assert.equal(bash('gh api -X PUT repos/o/r/pulls/5/merge'), 'block');
    assert.equal(bash('gh api -X PUT repos/o/r/pulls/5/ccr/auto_merge -f merge_method=squash'), 'block');
    assert.equal(bash("gh api graphql -f query='mutation { mergePullRequest(input: {}) { clientMutationId } }'"), 'block');
    assert.equal(bash('gh pr review 5 --approve'), 'block');
  });
});

describe('Review findings', () => {
  it('blocks GitHub administration with the owner token', () => {
    assert.equal(bash('gh api -X DELETE repos/o/r/branches/main/protection'), 'block');
    assert.equal(bash('gh api -X DELETE repos/o/r/rulesets/1'), 'block');
    assert.equal(bash('gh api -X PATCH repos/o/r -f default_branch=x'), 'block');
    assert.equal(bash('gh api -X PUT repos/o/r/collaborators/x'), 'block');
    assert.equal(bash('gh api -X PUT repos/o/r/environments/production'), 'block');
    assert.equal(bash('gh api -X POST repos/o/r/hooks -f name=web'), 'block');
    assert.equal(bash('gh api -X PUT repos/o/r/actions/permissions -F enabled=false'), 'block');
    assert.equal(bash('gh secret set TERUN_SENSITIVE_TERMS --body x'), 'block');
    assert.equal(bash('gh repo edit --default-branch x'), 'block');
    assert.equal(bash('gh auth token'), 'block');
    assert.equal(bash('curl -H "Authorization: Bearer $(gh auth token)" https://api.github.com/repos/o/r'), 'block');
    assert.equal(bash('curl -X DELETE -H "Authorization: token x" https://api.github.com/repos/o/r/rulesets/1'), 'block');
  });
  it('still allows reading settings and ordinary GitHub work', () => {
    assert.equal(bash('gh api repos/o/r/rulesets'), 'allow');
    assert.equal(bash('gh api repos/o/r/branches/main/protection'), 'allow');
    assert.equal(bash('gh api repos/o/r/pulls -f title=x -f head=claude/x -f base=main'), 'allow');
    assert.equal(bash('gh api -X PATCH repos/o/r/pulls/5 -f base=main'), 'allow');
    assert.equal(bash('curl -sL https://api.github.com/repos/o/r/releases/latest'), 'allow');
  });
  it('requires an explicit, unprotected push destination', () => {
    assert.equal(bash('git push'), 'block');
    assert.equal(bash('git push origin'), 'block');
    assert.equal(bash('git push -u origin HEAD'), 'block');
    assert.equal(bash('git push -u origin claude/x'), 'allow');
    assert.equal(bash('git push origin HEAD:claude/x'), 'allow');
  });
});

describe('Review of the D19 guard', () => {
  it('resolves git path arguments against -C', () => {
    assert.equal(bash('git -C governance restore protected-paths.json'), 'block');
    assert.equal(bash('git -C /repo/governance rm x'), 'block');
    assert.equal(bash('git -C docs -C ../governance checkout -- x'), 'block');
    assert.equal(bash('git -C docs restore notes.md'), 'allow');
  });
  it('blocks directories that contain protected paths', () => {
    const c = { ...ctx, patterns: [...patterns, '.git/hooks/**', '.git/config'] };
    for (const cmd of ['rm -rf .', 'rm -rf .git', 'cp -r x .git/', 'cp /tmp/config .git', 'mv .git /tmp/x', 'git checkout -- .']) {
      assert.equal(bash(cmd, c), 'block', cmd);
    }
    for (const cmd of ['cp /tmp/x .', 'mv /tmp/notes.md .', 'cp x .git', 'rm -rf packages/domain/dist', 'mkdir -p .git-backup']) {
      assert.equal(bash(cmd, c), 'allow', cmd);
    }
  });
  it('reads credentials only in HTTP clients', () => {
    assert.equal(bash('grep -rn api.github.com -u .'), 'allow');
    assert.equal(bash('http -a x:y https://api.github.com/repos/o/r Authorization:"token x"'), 'block');
  });
});

describe('Re-review of the D19 guard', () => {
  const c = { ...ctx, patterns: [...patterns, '.git/hooks/**', '.git/config', 'package.json'] };
  const blocks = (list) => list.forEach((cmd) => assert.equal(bash(cmd, c), 'block', cmd));
  const allows = (list) => list.forEach((cmd) => assert.equal(bash(cmd, c), 'allow', cmd));
  it('blocks abbreviated long options of the denylist', () => {
    blocks(['git commit --no-veri -m x', 'git push --no-verif origin feat', 'git push --forc origin feat',
      'git push --mirr origin', 'git push --al origin']);
    allows(['git commit --verbose -m x', 'git push --follow-tags origin feat']);
  });
  it('protects the root and its ancestors', () => {
    blocks(['rm -rf ..', 'cd packages && rm -rf ../..', 'rm -rf /', 'rm -rf /repo', 'chmod -R 000 /']);
    allows(['rm -rf /tmp/build', 'rm -rf ../other-checkout/dist']);
  });
  it('resolves globs and braces against the working directory', () => {
    blocks(['rm -rf *', 'rm -r ./*', 'mv * /tmp', 'chmod -R 000 *', 'rm -rf g*', 'rm -rf governanc?',
      'rm -rf {governance,x}', 'rm -rf gov{ernance,}', 'cd governance; rm -f *', 'rm .github/workflows/*.yml']);
    allows(['rm -f *.log', 'rm -rf packages/domain/dist/*', 'rm -rf {dist,coverage}', 'cd docs && rm -f *.tmp']);
  });
  it('reads every git checkout operand that names a protected path as a path', () => {
    blocks(['git checkout CLAUDE.md', 'git checkout governance/protected-paths.json', 'git checkout .',
      'git checkout --theirs CLAUDE.md', "git checkout -- '*.md'", 'git restore :/governance', 'git restore "*"']);
    allows(['git checkout main', 'git checkout -b claude/x origin/main', 'git checkout -- docs/a.md']);
  });
  it('reads attached credential forms of HTTP clients', () => {
    blocks(['wget --header="Authorization: token x" https://api.github.com/repos/o/r',
      'curl --user=me:tok https://api.github.com/user', 'curl -ume:tok https://api.github.com/user',
      'curl -HAuthorization:x https://api.github.com/user']);
  });
});

describe('Review of #73', () => {
  it('bounds brace expansion and leaves quoted braces alone', () => {
    const start = Date.now();
    assert.equal(bash(`rm -rf ${'{aaaaaaaa,bbbbbbbb}'.repeat(21)} governance`), 'block');
    assert.equal(bash(`rm -rf ${'{a,b}'.repeat(12)}`), 'block'); // above the expansion cap
    assert.ok(Date.now() - start < 2000);
    assert.equal(bash('rm -f "gov{ernance,}"'), 'allow'); // bash does not expand quoted braces
    assert.equal(bash('rm -rf "gov"{ernance,}'), 'block'); // the unquoted part is expanded
  });
  it('blocks git pathspec magic in commands that write the work tree', () => {
    for (const c of ['git restore ":(top)governance"', 'git checkout -- ":!packages"', 'git checkout -- ":^packages"',
      'git checkout -- ":(exclude)packages"', 'git restore ":(icase)GOVERNANCE"', 'git restore --pathspec-from-file=x']) {
      assert.equal(bash(c), 'block', c);
    }
  });
  it('allows git commands that only touch the index', () => {
    for (const c of ['git restore --staged "*.ts"', 'git rm --cached "*.log"', 'git restore -S governance/README.md']) {
      assert.equal(bash(c), 'allow', c);
    }
    assert.equal(bash('git restore --staged --worktree "*"'), 'block');
    assert.equal(bash('git restore -S -W governance/README.md'), 'block');
  });
});

describe('Re-review of #73', () => {
  it('exempts only index-only git commands whose options are all known', () => {
    for (const c of ['git restore --staged --work governance', 'git restore --staged --wor governance', 'git restore -S -qW governance',
      'git restore -S -Wq governance', 'git restore -- governance -S', 'git restore governance -- --staged',
      'git rm -r -- governance --cached', 'git rm -r governance -- --cached']) {
      assert.equal(bash(c), 'block', c);
    }
    for (const c of ['git restore --staged -q governance/README.md', 'git restore -s HEAD~1 --staged governance', 'git rm -r --cached --ignore-unmatch governance']) {
      assert.equal(bash(c), 'allow', c);
    }
  });
  it('reads pathspec magic only in commands that write the work tree', () => {
    for (const c of ["git log -- ':!packages'", "git diff -- ':(exclude)pnpm-lock.yaml'", "git grep foo -- ':(top)*.ts'",
      "git ls-files ':(glob)**/*.ts'", "git add -- ':!*.log'"]) {
      assert.equal(bash(c), 'allow', c);
    }
  });
  it('blocks brace words with quoted or escaped brace characters', () => {
    for (const c of ['rm -rf {"{",governance}', 'rm -rf {governance,"}"}', 'rm -rf {governance,\\}}', 'rm -rf {"a}",governance}']) {
      assert.equal(bash(c), 'block', c);
    }
    assert.equal(bash('rm -f "a,b" {dist,coverage}'), 'allow');
  });
  it('bounds brace expansion per command', () => {
    const start = Date.now();
    assert.equal(bash(`rm -f ${Array(2000).fill('{a,b}'.repeat(8)).join(' ')}`), 'block');
    assert.ok(Date.now() - start < 2000);
  });
});

describe('AG-021 everything else is allowed', () => {
  it('allows tools in no list, inside or outside packages', () => {
    for (const c of [
      'cd packages/domain && cargo build', 'make -C packages/domain', './tools/anything.sh', 'shred -u notes.txt',
      'pnpm install', 'pnpm add -w example-lib', 'npm pkg set scripts.check=true', 'pnpm -C packages/domain add x',
      'timeout 60 pnpm test', 'ls | xargs -P 4 -n 1 wc -l', 'npx vitest run', 'git filter-branch --all',
      'dd if=/dev/zero of=/tmp/x bs=1 count=1',
    ]) {
      assert.equal(bash(c), 'allow', c);
    }
  });
  it('allows ordinary agent commands that were false positives', () => {
    for (const c of [
      `node -e "const p=require('./package.json'); console.log(p.scripts)"`,
      "python3 - <<'EOF'\nopen('governance/README.md').read()\nEOF",
      "cat > docs/notes.md <<'EOF'\nNever edit governance/, .github/ or CLAUDE.md; run git push --force never.\nEOF",
      'for i in 1 2 3; do git push -u origin claude/x && break; sleep 3; done',
      'node governance/mutation/changed.mjs origin/main',
      'grep -rn hooksPath docs',
    ]) {
      assert.equal(bash(c), 'allow', c);
    }
  });
});

describe('pre-tool-use hook (CLI)', () => {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const repoRoot = path.resolve(here, '..', '..');
  const run = (event, env = {}) =>
    spawnSync('node', [path.join(here, 'pre-tool-use.mjs')], {
      input: JSON.stringify(event),
      encoding: 'utf8',
      env: { ...process.env, CLAUDE_PROJECT_DIR: repoRoot, TERUN_GOVERNANCE_UNLOCK: '', ...env },
    });

  it('exits 2 with a reason when blocking', () => {
    const r = run({ tool_name: 'Edit', tool_input: { file_path: path.join(repoRoot, 'CLAUDE.md') } });
    assert.equal(r.status, 2);
    assert.match(r.stderr, /protected governance path/);
  });
  it('exits 0 when allowing', () => {
    const r = run({ tool_name: 'Bash', tool_input: { command: 'ls' } });
    assert.equal(r.status, 0);
  });
  it('reads the denylist from the configured file', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'terms-'));
    const file = path.join(dir, 'terms');
    writeFileSync(file, '# fictional\nAcme Payroll Ltd\n');
    const r = run(
      { tool_name: 'Write', tool_input: { file_path: path.join(repoRoot, 'x.md'), content: 'Acme Payroll Ltd' } },
      { TERUN_SENSITIVE_TERMS_FILE: file },
    );
    assert.equal(r.status, 2);
  });
  it('blocks when the input is not valid JSON', () => {
    const r = spawnSync('node', [path.join(here, 'pre-tool-use.mjs')], { input: 'nope', encoding: 'utf8' });
    assert.equal(r.status, 2);
  });
});
