// Pure decision logic of the agent guard. No I/O here: everything is passed in.
// Used by the PreToolUse hook (pre-tool-use.mjs) and covered by core.test.mjs.

const WRITE_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit']);

/** Converts a simple glob (supports `**`, `*`, `?`) to an anchored RegExp. */
export function globToRegExp(glob) {
  let re = '';
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === '*') {
      if (glob[i + 1] === '*') {
        re += '.*';
        i++;
        if (glob[i + 1] === '/') i++;
      } else {
        re += '[^/]*';
      }
    } else if (c === '?') {
      re += '[^/]';
    } else {
      re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
    }
  }
  return new RegExp(`^${re}$`);
}

/** Normalizes a path to a repository-relative POSIX path, or null if outside the repository. */
export function toRepoRelative(filePath, root) {
  const norm = (p) => p.replace(/\\/g, '/').replace(/\/+/g, '/');
  const r = norm(root).replace(/\/$/, '');
  let p = norm(filePath);
  if (!p.startsWith('/')) p = `${r}/${p}`;
  const parts = [];
  for (const seg of p.split('/')) {
    if (seg === '' || seg === '.') continue;
    if (seg === '..') parts.pop();
    else parts.push(seg);
  }
  const abs = `/${parts.join('/')}`;
  if (abs === r) return '';
  if (!abs.startsWith(`${r}/`)) return null;
  return abs.slice(r.length + 1);
}

export function isProtectedPath(relPath, patterns) {
  if (relPath === null) return false;
  return patterns.some((g) => globToRegExp(g).test(relPath));
}

/** Literal tokens used to spot protected paths inside shell commands. */
export function protectedTokens(patterns) {
  return patterns.map((g) => g.replace(/\/?\*\*.*$/, '').replace(/\*.*$/, '')).filter(Boolean);
}

const BYPASS_RULES = [
  [/--no-verify\b/, 'skipping git hooks (--no-verify) is not allowed'],
  [/\bgit\s+commit\b.*\s-n(\s|$)/, 'skipping git hooks (commit -n) is not allowed'],
  [/\bgit\s+push\b.*(\s--force(-with-lease|-if-includes)?\b|\s-f(\s|$)|\s\+\S)/, 'force push is not allowed'],
  [/\bgit\s+push\b.*(\s|:)(main|master)(\s|$)/, 'pushing to main is not allowed; open a pull request'],
  [/core\.hooksPath|\b(LEFTHOOK|HUSKY)=0\b|\bLEFTHOOK_EXCLUDE=|disableAllHooks/, 'disabling hooks is not allowed'],
  [/\bgh\s+pr\s+(merge|review)\b|\/pulls\/\d+\/(merge|reviews)\b/, 'merging or reviewing pull requests is reserved to humans'],
  [/TERUN_GOVERNANCE_UNLOCK/, 'only a human can unlock governance, when starting the agent session'],
];

const READ_ONLY_COMMANDS = new Set([
  'cat', 'head', 'tail', 'less', 'more', 'grep', 'rg', 'ls', 'wc', 'diff', 'stat', 'file',
  'jq', 'sort', 'uniq', 'echo', 'printf', 'true', 'cut', 'tree', 'readlink', 'realpath', 'basename', 'dirname',
]);
const READ_ONLY_GIT = new Set(['status', 'diff', 'log', 'show', 'ls-files', 'blame', 'add', 'grep', 'rev-parse', 'cat-file']);

function isReadOnlySegment(segment) {
  let s = segment.trim();
  if (s === '') return true;
  s = s.replace(/\d?>&\d/g, '').replace(/\d?>\s*\/dev\/null/g, '');
  if (/>/.test(s)) return false;
  const words = s.split(/\s+/).filter((w) => !/^[A-Za-z_][A-Za-z0-9_]*=/.test(w));
  const [cmd, sub] = words;
  if (cmd === undefined) return true;
  if (cmd === 'git') return READ_ONLY_GIT.has(sub ?? '');
  if (cmd === 'find') return !/\s-(delete|exec|execdir|ok|okdir|fprint|fprintf|fls)\b/.test(s);
  if (cmd === 'sed') return !/\s(-[a-zA-Z]*i|--in-place)\b/.test(s);
  if (cmd === 'node') return /^node\s+--test(\s|$)/.test(s);
  if (cmd === 'pnpm') return /^pnpm\s+(-s\s+)?(run\s+)?(check|governance:test|spec:validate)(\s|$)/.test(s);
  return READ_ONLY_COMMANDS.has(cmd);
}

export function isReadOnlyCommand(command) {
  return command.split(/\|\||&&|;|\||\n/).every(isReadOnlySegment);
}

export function findSensitiveTerm(text, terms) {
  if (!text || terms.length === 0) return false;
  const haystack = text.toLowerCase();
  return terms.some((t) => haystack.includes(t.toLowerCase()));
}

function writtenContent(toolName, input) {
  switch (toolName) {
    case 'Write':
      return input.content ?? '';
    case 'Edit':
      return input.new_string ?? '';
    case 'MultiEdit':
      return (input.edits ?? []).map((e) => e.new_string ?? '').join('\n');
    case 'NotebookEdit':
      return input.new_source ?? '';
    default:
      return '';
  }
}

/**
 * @param {{tool_name: string, tool_input: Record<string, any>}} event
 * @param {{root: string, patterns: string[], unlocked: boolean, sensitiveTerms: string[]}} ctx
 * @returns {{decision: 'allow'} | {decision: 'block', reason: string}}
 */
export function evaluate(event, ctx) {
  const tool = event.tool_name;
  const input = event.tool_input ?? {};
  const block = (reason) => ({ decision: 'block', reason });

  if (WRITE_TOOLS.has(tool)) {
    const target = input.file_path ?? input.notebook_path ?? '';
    const rel = toRepoRelative(target, ctx.root);
    if (!ctx.unlocked && isProtectedPath(rel, ctx.patterns)) {
      return block(`"${rel}" is a protected governance path. Agents cannot modify it; describe the change for a human code owner instead.`);
    }
    if (findSensitiveTerm(writtenContent(tool, input), ctx.sensitiveTerms)) {
      return block('The content matches a term of the local sensitive-terms denylist (term not shown). The repository is public: use fictional data.');
    }
    return { decision: 'allow' };
  }

  if (tool === 'Bash') {
    const command = String(input.command ?? '');
    for (const [re, reason] of BYPASS_RULES) {
      if (re.test(command)) return block(reason);
    }
    if (!ctx.unlocked) {
      const tokens = protectedTokens(ctx.patterns);
      if (tokens.some((t) => command.includes(t)) && !isReadOnlyCommand(command)) {
        return block('The command may modify a protected governance path. Only read-only commands may reference protected paths.');
      }
    }
    if (findSensitiveTerm(command, ctx.sensitiveTerms)) {
      return block('The command contains a term of the local sensitive-terms denylist (term not shown). The repository is public: use fictional data.');
    }
  }
  return { decision: 'allow' };
}
