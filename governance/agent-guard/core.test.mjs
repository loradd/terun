import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { evaluate, globToRegExp, isReadOnlyCommand, toRepoRelative } from './core.mjs';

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
    assert.equal(bash('find governance -name "*.mjs" -delete'), 'block');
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
  it('still blocks heredocs written to protected paths or run by interpreters', () => {
    assert.equal(bash("cat > governance/x.mjs <<'EOF'\nx\nEOF"), 'block');
    assert.equal(bash("cat <<'EOF' | tee .github/workflows/l1.yml\nx\nEOF"), 'block');
    assert.equal(bash("python3 - <<'EOF'\nopen('governance/x','w')\nEOF"), 'block');
    assert.equal(bash("bash <<'EOF'\nrm -rf .claude\nEOF"), 'block');
    assert.equal(bash('bash -c "rm CLAUDE.md"'), 'block');
    assert.equal(bash(`node -e "require('fs').rmSync('governance', {recursive: true})"`), 'block');
    assert.equal(bash('echo "$(rm lefthook.yml)"'), 'block');
  });
  it('still blocks indirect paths: cd, variables, absolute and globbed paths', () => {
    assert.equal(bash('cd docs && rm ../governance/README.md'), 'block');
    assert.equal(bash('F=governance/x.mjs; rm "$F"'), 'block');
    assert.equal(bash('for f in .github/*; do rm "$f"; done'), 'block');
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

describe('Bypasses per purpose', () => {
  it('reads -f of a later gh api call as a field, not as a force push', () => {
    assert.equal(bash('git push -u origin claude/x && gh api repos/o/r/pulls -f title=x -f head=claude/x'), 'allow');
  });
  it('keeps git outside its allowlist and force options blocked', () => {
    assert.equal(bash('git push --force-with-lease origin x'), 'block');
    assert.equal(bash('git push origin x -f'), 'block');
    assert.equal(bash('git push origin HEAD:refs/heads/beta'), 'block');
    assert.equal(bash('/usr/bin/git push origin main'), 'block');
    assert.equal(bash('git -c core.hooksPath=/dev/null commit -m x'), 'block');
    assert.equal(bash('git commit -anm x'), 'block');
    assert.equal(bash('git filter-branch --all'), 'block');
    assert.equal(bash('env LEFTHOOK=0 git commit -m x'), 'block');
    assert.equal(bash('cat > ~/.claude/settings.json <<EOF\n{}\nEOF'), 'block');
    assert.equal(bash('node -e "process.env.TERUN_GOVERNANCE_UNLOCK=1"'), 'block');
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
  it('reads package manager commands as writes to the package.json of their directory', () => {
    const c = { ...ctx, patterns: [...patterns, 'package.json'] };
    for (const cmd of [
      'npm pkg set scripts.check=true', 'pnpm pkg set scripts.check=true', 'pnpm pkg delete scripts.check',
      'npm set-script check true', 'yarn add left-pad', 'pnpm add -D example-lib', 'pnpm add -w example-lib',
      'pnpm -w remove vitest', 'npm install example-lib', 'cd packages/domain && pnpm add -w example-lib',
      'pnpm -C . add example-lib',
    ]) {
      assert.equal(bash(cmd, c), 'block', cmd);
    }
    for (const cmd of [
      'cd packages/domain && pnpm add -D example-lib', 'cd packages/domain && npm pkg set scripts.test=vitest',
      'pnpm -C packages/domain add example-lib', 'pnpm --filter @terun/domain add example-lib',
      'pnpm install', 'pnpm install --frozen-lockfile', 'npm view example-lib time', 'pnpm -s check',
    ]) {
      assert.equal(bash(cmd, c), 'allow', cmd);
    }
  });
  it('reads dd operands as paths', () => {
    assert.equal(bash('printf x | dd of=governance/x.mjs'), 'block');
    assert.equal(bash('dd if=/dev/zero of=/tmp/x bs=1 count=1'), 'allow');
  });
  it('allows only commands from the allowlist (AG-019)', () => {
    assert.equal(bash('shred -u notes.txt'), 'block');
    assert.equal(bash('./tools/anything.sh'), 'block');
    assert.equal(bash("xargs -P 4 -I{} sh -c 'shred {}'"), 'block');
    for (const c of ['pnpm install', 'mkdir -p apps/api', 'ls | xargs -P 4 -n 1 wc -l', 'timeout 60 pnpm test', 'node scripts/x.mjs', 'python3 -m json.tool a.json', 'npx vitest run']) {
      assert.equal(bash(c), 'allow', c);
    }
  });
});

describe('isReadOnlyCommand', () => {
  it('treats redirections as writes except to /dev/null', () => {
    assert.equal(isReadOnlyCommand('cat a 2>/dev/null'), true);
    assert.equal(isReadOnlyCommand('cat a > b'), false);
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
