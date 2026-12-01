import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseShell } from './shell.mjs';

const words = (src) => parseShell(src).map((c) => c.words.map((w) => w.v));

describe('parseShell', () => {
  it('splits simple commands on operators and newlines', () => {
    assert.deepEqual(words('a 1 && b 2 || c; d | e & f\ng'), [['a', '1'], ['b', '2'], ['c'], ['d'], ['e'], ['f'], ['g']]);
  });
  it('keeps quoted text as one word and removes the quotes', () => {
    assert.deepEqual(words(`git commit -m 'a b' -m "c \\"d\\""`), [['git', 'commit', '-m', 'a b', '-m', 'c "d"']]);
    assert.deepEqual(words('echo a\\ b'), [['echo', 'a b']]);
  });
  it('separates redirections from words and ignores file descriptor duplication', () => {
    const [cmd] = parseShell('cat a 2>&1 > out.txt >>log 2>/dev/null');
    assert.deepEqual(cmd.words.map((w) => w.v), ['cat', 'a']);
    assert.deepEqual(cmd.redirects.map((r) => [r.op, r.v]), [['>', 'out.txt'], ['>>', 'log'], ['>', '/dev/null']]);
  });
  it('reads heredoc and here-string bodies as text of their command', () => {
    const [cmd, next] = parseShell("cat > f.md <<'EOF'\nline (1) it's\nEOF\necho done");
    assert.deepEqual(cmd.bodies, ["line (1) it's"]);
    assert.deepEqual(next.words.map((w) => w.v), ['echo', 'done']);
    assert.deepEqual(parseShell('\tcat <<-X\n\tbody\n\tX').at(0).bodies, ['body']);
    assert.deepEqual(parseShell('node <<< "1+1"').at(0).bodies, ['1+1']);
  });
  it('returns commands inside substitutions and marks the outer word as dynamic', () => {
    const cmds = parseShell(`git commit -m "$(cat <<'EOF'\nfix: it's (done)\nEOF\n)" && echo \`rm x\``);
    assert.deepEqual(cmds.map((c) => c.words[0].v), ['cat', 'git', 'rm', 'echo']);
    assert.deepEqual(cmds[0].bodies, ["fix: it's (done)"]);
    assert.equal(cmds[1].words[3].dyn, true);
    assert.deepEqual(words('diff <(sort a) b'), [['sort', 'a'], ['diff', '<(sort a)', 'b']]);
  });
  it('marks variables as dynamic and skips comments', () => {
    const [cmd] = parseShell('rm "$F" ${G}/x y # rm z');
    assert.deepEqual(cmd.words.map((w) => [w.v, w.dyn]), [['rm', false], ['$F', true], ['${G}/x', true], ['y', false]]);
  });
});
