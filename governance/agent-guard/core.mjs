// Pure decision logic of the agent guard. No I/O here: everything is passed in.
// Used by the PreToolUse hook (pre-tool-use.mjs) and covered by core.test.mjs.
import { parseShell } from './shell.mjs';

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

/** Literal tokens used to spot protected paths inside code or unresolved shell words. */
export function protectedTokens(patterns) {
  return patterns.map((g) => g.replace(/\/?\*\*.*$/, '').replace(/\*.*$/, '')).filter(Boolean);
}

/** True when `text` contains a protected token as a path component (not inside a longer name). */
function mentionsProtected(text, patterns) {
  return protectedTokens(patterns).some((t) =>
    new RegExp(`(^|[^\\w.-])${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^\\w.-])`).test(text),
  );
}

// ---- Allowlists per purpose -------------------------------------------------------------------

/** Inspection: commands that only read, so they may reference protected paths. */
const INSPECT = new Set([
  'cat', 'head', 'tail', 'less', 'more', 'grep', 'rg', 'ls', 'wc', 'diff', 'stat', 'file', 'jq', 'sort', 'uniq',
  'echo', 'printf', 'true', 'false', 'cut', 'tree', 'readlink', 'realpath', 'basename', 'dirname', 'pwd', 'cd',
  'pushd', 'popd', 'test', '[', 'which', 'type', 'for', 'select', 'case', 'sha256sum', 'md5sum', 'cmp', 'column',
]);
const INSPECT_GIT = new Set(['status', 'diff', 'log', 'show', 'ls-files', 'ls-tree', 'blame', 'add', 'grep',
  'rev-parse', 'cat-file', 'fetch', 'ls-remote', 'describe', 'shortlog', 'reflog', 'merge-base', 'rev-list',
  'show-ref', 'for-each-ref', 'name-rev', 'check-ignore', 'range-diff', 'version']);
/** Repository scripts that only read: tests, checks and the sensitive-terms scan. */
const INSPECT_SCRIPTS = [
  /^node --test(\s|$)/,
  /^node (\.\/)?governance\/sensitive-scan\.mjs(\s|$)/,
  /^pnpm (-s )?(run )?(check|governance:test|spec:validate)(\s|$)/,
];
/** Version control: git subcommands agents may run (push and commit are further restricted). */
const GIT = new Set([...INSPECT_GIT, 'branch', 'switch', 'checkout', 'restore', 'pull', 'commit', 'push', 'stash',
  'reset', 'rebase', 'merge', 'cherry-pick', 'revert', 'tag', 'remote', 'config', 'mv', 'rm', 'clean', 'apply',
  'format-patch', 'worktree', 'init', 'clone', 'symbolic-ref', 'notes', 'help']);
const PUSH_OPTIONS = /^(-u|--set-upstream|--dry-run|-q|--quiet|-v|--verbose|--porcelain|--(no-)?progress|-[uqv]+)$/;
const PROTECTED_BRANCHES = new Set(['main', 'master', 'beta', 'stable']);
/** Options whose value is free text (messages, bodies), never a path. */
const TEXT_OPTIONS = {
  git: /^(-m|--message|-[a-zA-Z]*m)$/,
  gh: /^(-t|--title|-b|--body|-f|-F|--field|--raw-field|-q|--jq|--template|-H|--header)$/,
};
const SHELLS = new Set(['sh', 'bash', 'zsh', 'dash', 'ksh', 'eval']);
const INTERPRETERS = new Set(['node', 'python', 'python3', 'perl', 'ruby', 'deno', 'bun', 'tsx', 'php', 'awk']);
/**
 * Every command an agent may run (AG-019). Inspection, git, gh and interpreters are further restricted above and
 * below. To add a tool, a human extends this list (protected file).
 */
const COMMANDS = new Set([
  ...INSPECT, ...SHELLS, ...INTERPRETERS,
  // shell built-ins and keywords
  'export', 'unset', 'set', 'source', '.', 'exit', 'return', 'read', 'local', 'declare', 'typeset', 'readonly',
  'shift', 'wait', 'trap', 'hash', 'sleep', 'done', 'fi', 'esac', 'in', 'printenv', 'seq', 'date', 'id', 'whoami',
  'uname', 'hostname',
  // files and text
  'mkdir', 'touch', 'cp', 'mv', 'rm', 'rmdir', 'ln', 'chmod', 'tee', 'sed', 'find', 'xargs', 'tr', 'paste', 'comm',
  'nl', 'tac', 'rev', 'fold', 'expand', 'base64', 'od', 'xxd', 'hexdump', 'strings', 'du', 'df', 'mktemp', 'tar',
  'gzip', 'gunzip', 'zip', 'unzip', 'dd', 'egrep', 'fgrep', 'yq', 'cmp', 'shasum',
  // development tools of this repository
  'git', 'gh', 'npm', 'npx', 'pnpm', 'corepack', 'tsc', 'vitest', 'playwright', 'openspec', 'lefthook', 'commitlint',
  'eslint', 'prettier', 'make', 'docker', 'curl', 'wget', 'ps', 'pgrep', 'kill', 'pkill', 'gitleaks',
]);
const WRAPPERS = new Set(['nohup', 'time', 'command', 'exec', 'builtin', 'nice', 'xargs', 'env', 'timeout',
  'if', 'then', 'else', 'elif', 'while', 'until', 'do', '!', '{', '}']);
/** A wrapper option followed by its value (`xargs -P 4`, `nice -n 5`, `timeout 60`). */
const WRAPPER_VALUE = /^(-[PnLIdEsa]|--max-procs|--max-args|timeout)$/;
/** Legacy patterns, applied only to code run by an interpreter, whose structure is unknown. */
const CODE_RULES = [
  [/--no-verify\b|\bgit\b.*\bcommit\b.*\s-n\b/, 'skipping git hooks is not allowed'],
  [/\bgit\b.*\bpush\b.*(--force|\s-f\b|\s\+\w)/, 'force push is not allowed'],
  [/core\.hooksPath|disableAllHooks|\b(LEFTHOOK|HUSKY)\b.{0,4}0/, 'disabling hooks is not allowed'],
  [/TERUN_GOVERNANCE_UNLOCK/, 'only a human can unlock governance, when starting the agent session'],
];

const MERGE = 'merging or reviewing pull requests is reserved to humans';

function checkGit(words, block) {
  let i = 0;
  while (words[i]?.startsWith('-')) {
    if (/^-[Cc]$/.test(words[i])) i++;
    if (/core\.hookspath/i.test(words[i])) return block('disabling hooks is not allowed');
    i++;
  }
  const [sub, ...rest] = words.slice(i);
  if (sub !== undefined && !GIT.has(sub)) return block(`"git ${sub}" is not in the agents' git allowlist; ask a human to run it.`);
  const options = [];
  for (let j = 0; j < rest.length; j++) {
    options.push(rest[j]);
    if (sub === 'commit' && TEXT_OPTIONS.git.test(rest[j])) j++;
  }
  if (options.includes('--no-verify')) return block('skipping git hooks (--no-verify) is not allowed');
  if (sub === 'commit' && options.some((o) => /^-[a-zA-Z]*n/.test(o) && !o.startsWith('--'))) {
    return block('skipping git hooks (commit -n) is not allowed');
  }
  if (sub === 'config' && options.some((o) => /core\.hookspath/i.test(o))) return block('disabling hooks is not allowed');
  if (sub !== 'push') return null;
  const refspecs = [];
  for (const o of options) {
    if (/^(--force|-f$|-[a-z]*f|\+)/.test(o)) return block('force push is not allowed');
    if (o.startsWith('-') && !PUSH_OPTIONS.test(o)) return block(`git push option "${o}" is not in the allowlist.`);
    if (!o.startsWith('-')) refspecs.push(o);
  }
  if (refspecs.length < 2) return block('name the branch to push, e.g. "git push -u origin <branch>"');
  for (const r of refspecs.slice(1)) {
    const dst = r.split(':').pop().replace(/^refs\/heads\//, '');
    if (PROTECTED_BRANCHES.has(dst)) return block(`pushing to ${dst} is not allowed; open a pull request`);
    if (dst === 'HEAD' || dst === '') return block('name the destination branch, e.g. "git push origin HEAD:<branch>"');
  }
  return null;
}

const ADMIN = 'administering the repository (settings, protection, rulesets, access, secrets) is reserved to humans';
/** Repository settings endpoints: any non-GET call on them is an administration action. */
const ADMIN_ENDPOINT = new RegExp(
  '^/?(orgs/|enterprises/|repos/[^/]+/[^/]+/?$|repos/[^/]+/[^/]+/(branches/[^/]+/protection|rulesets|collaborators|' +
    'invitations|hooks|environments|actions/(permissions|secrets|variables|runners|oidc)|secrets|keys|teams|' +
    'transfer|topics|vulnerability-alerts|automated-security-fixes|private-vulnerability-reporting|properties|' +
    'autolinks|interaction-limits|pages|code-scanning/default-setup|dependabot/secrets|codespaces/secrets)\\b)',
);

function checkCurl(words, block) {
  const toGitHub = words.some((w) => /api\.github\.com/.test(w));
  const auth = words.some((w) => /^authorization:|gh auth token|^--oauth2-bearer$|^(-u|--user)$/i.test(w));
  return toGitHub && auth ? block(`${ADMIN}; use gh api, whose calls the guard can check`) : null;
}

function checkGh(words, block) {
  const [group, sub] = words;
  if (group === 'pr' && (sub === 'merge' || sub === 'review')) return block(MERGE);
  if (['secret', 'variable', 'ruleset'].includes(group) && !['list', 'view', 'check'].includes(sub)) return block(ADMIN);
  if (group === 'repo' && ['edit', 'delete', 'rename', 'archive', 'unarchive', 'deploy-key'].includes(sub)) return block(ADMIN);
  if (group === 'auth' && sub !== 'status') return block('gh auth is reserved to humans; the token never leaves gh');
  if (group !== 'api') return null;
  let method = null;
  let hasFields = false;
  let endpoint = '';
  let body = '';
  for (let i = 1; i < words.length; i++) {
    const w = words[i];
    const inline = /^(-X|--method=)(.+)$/.exec(w);
    if (inline) method = inline[2];
    else if (w === '-X' || w === '--method') method = words[++i];
    else if (/^(-f|-F|--field|--raw-field)$/.test(w)) {
      hasFields = true;
      body += ` ${words[++i]}`;
    } else if (w === '--input') {
      hasFields = true;
      i++;
    }
    else if (/^(-H|--header|-q|--jq|-t|--template|--hostname|-p|--preview|--cache)$/.test(w)) i++;
    else if (!w.startsWith('-') && !endpoint) endpoint = w;
  }
  method = (method ?? (hasFields ? 'POST' : 'GET')).toUpperCase();
  if (endpoint === 'graphql') {
    const merges = /\bmutation\b[\s\S]*\b(mergePullRequest|enablePullRequestAutoMerge|addPullRequestReview|submitPullRequestReview|mergeBranch)\b/;
    const admin = /\bmutation\b[\s\S]*\b((create|update|delete)(BranchProtectionRule|RepositoryRuleset)|(update|delete|archive|transfer)Repository)\b/;
    if (admin.test(body)) return block(ADMIN);
    return merges.test(body) ? block(MERGE) : null;
  }
  if (method !== 'GET' && ADMIN_ENDPOINT.test(endpoint)) return block(ADMIN);
  if (method !== 'GET' && /(\/pulls\/\d+\/(merge|reviews|ccr\/auto_merge)|^\/?repos\/[^/]+\/[^/]+\/merges)\b/.test(endpoint)) {
    return block(MERGE);
  }
  return null;
}

/**
 * Package managers rewrite a package.json without naming it: returns the directory whose package.json the command
 * writes (`null` when it writes none or the target is a filtered workspace package, which is never the root).
 */
function packageManifestDir(cmd, args, cwd, root) {
  if (!['npm', 'pnpm', 'yarn'].includes(cmd) || args.some((a) => /^(--filter|-F)$/.test(a))) return null;
  let dir = cwd;
  const positional = [];
  for (let i = 0; i < args.length; i++) {
    if (/^(-C|--dir|--prefix)$/.test(args[i])) dir = args[++i]?.startsWith('/') ? args[i] : `${cwd}/${args[i]}`;
    else if (/^(-w|--workspace-root)$/.test(args[i])) dir = root;
    else if (!args[i].startsWith('-')) positional.push(args[i]);
  }
  const [sub, ...rest] = positional;
  const writes =
    (sub === 'pkg' && ['set', 'delete'].includes(rest[0])) ||
    sub === 'set-script' ||
    ['add', 'remove', 'rm', 'uninstall', 'un', 'update', 'up', 'upgrade'].includes(sub) ||
    (['install', 'i'].includes(sub) && rest.length > 0);
  return writes ? dir : null;
}

function checkAssignment(name, value, block) {
  if (name === 'TERUN_GOVERNANCE_UNLOCK') return block('only a human can unlock governance, when starting the agent session');
  if ((name === 'LEFTHOOK' || name === 'HUSKY') && /^(0|false)$/i.test(value)) return block('disabling hooks is not allowed');
  if (name === 'LEFTHOOK_EXCLUDE' || name === 'LEFTHOOK_SKIP') return block('disabling hooks is not allowed');
  return null;
}

/**
 * Evaluates a shell command line command by command.
 * Purposes: inspection (may read protected paths), version control (git allowlist, restricted push and commit),
 * GitHub (merging and reviewing reserved to humans), anything else (allowed outside protected paths).
 * Text (commit messages, heredoc bodies, quoted option values) is never read as a path.
 */
function evaluateShell(command, ctx, block) {
  const resolve = (v, cwd) => toRepoRelative(v.startsWith('/') ? v : `${cwd}/${v}`, ctx.root);
  const touches = (word, cwd) => {
    if (word.dyn || /[*?[~]/.test(word.v)) return mentionsProtected(word.v, ctx.patterns);
    const rel = resolve(word.v.replace(/^-{0,2}[\w-]+=/, ''), cwd); // --file=x, dd of=x
    return isProtectedPath(rel, ctx.patterns) || isProtectedPath(`${rel}/`, ctx.patterns);
  };
  let cwd = ctx.root;
  let cwdProtected = false;
  let tainted = false;
  for (const { words: all, redirects, bodies } of parseShell(command)) {
    let start = 0;
    const assignments = [];
    while (start < all.length) {
      const w = all[start];
      const assign = /^([A-Za-z_][A-Za-z0-9_]*)=([\s\S]*)$/.exec(w.v);
      if (assign) assignments.push(assign);
      else if (!WRAPPERS.has(w.v) && !/^-/.test(w.v) && !WRAPPER_VALUE.test(all[start - 1]?.v ?? '')) break;
      start++;
    }
    const words = all.slice(start);
    const [path = '', ...args] = words.map((w) => w.v);
    const cmd = path.split('/').pop();
    if (['export', 'declare', 'typeset', 'readonly', 'local'].includes(cmd)) {
      for (const a of args) assignments.push(/^([A-Za-z_][A-Za-z0-9_]*)=?([\s\S]*)$/.exec(a) ?? []);
    }
    for (const [, name, value] of assignments) {
      const r = name && checkAssignment(name, value, block);
      if (r) return r;
      if (mentionsProtected(value ?? '', ctx.patterns)) tainted = true;
    }
    if (cmd === 'for' && words.some((w) => mentionsProtected(w.v, ctx.patterns))) tainted = true;
    if (args.includes('uninstall') && words.some((w) => w.v === 'lefthook')) return block('disabling hooks is not allowed');

    if (path && !COMMANDS.has(cmd)) {
      return block(`"${path}" is not in the agents' command allowlist (governance/agent-guard/core.mjs); ask a human.`);
    }
    const r =
      (cmd === 'git' && checkGit(args, block)) ||
      (cmd === 'gh' && checkGh(args, block)) ||
      ((cmd === 'curl' || cmd === 'wget') && checkCurl(args, block));
    if (r) return r;
    const textRe = TEXT_OPTIONS[cmd];
    const pathWords = words.filter((w, i) => i === 0 || !(textRe && textRe.test(words[i - 1].v)));

    // Code run by an interpreter: inline (-e/-c), heredoc or here-string.
    const code = bodies.filter(() => SHELLS.has(cmd) || INTERPRETERS.has(cmd));
    if (SHELLS.has(cmd)) {
      const inline = cmd === 'eval' ? args.join(' ') : args[args.indexOf('-c') + 1];
      for (const c of [...code, ...(args.includes('-c') || cmd === 'eval' ? [inline] : [])]) {
        const nested = evaluateShell(c ?? '', ctx, block);
        if (nested) return nested;
      }
    } else if (INTERPRETERS.has(cmd)) {
      const flag = args.findIndex((a) => /^(-e|-c|-p|--eval|--print)$/.test(a));
      if (flag >= 0) code.push(args[flag + 1] ?? '');
      if (cmd === 'awk') code.push(...args.filter((a) => !a.startsWith('-')).slice(0, 1));
      for (const c of code) {
        for (const [re, reason] of CODE_RULES) if (re.test(c)) return block(reason);
        if (!ctx.unlocked && mentionsProtected(c, ctx.patterns)) {
          return block('Code run by an interpreter references a protected governance path. Ask a human instead.');
        }
      }
    }

    // Hook settings outside the repository (user level) are never written by agents.
    const outputs = redirects.filter((x) => /^(>|>>|>\||&>|&>>|<>|>&)$/.test(x.op));
    const readOnly = isInspection(cmd, args, words);
    const manifestDir = packageManifestDir(cmd, args, cwd, ctx.root);
    const manifest = manifestDir === null ? [] : [{ v: `${manifestDir}/package.json`, dyn: false }];
    const targets = [...outputs, ...(readOnly ? [] : pathWords.slice(1)), ...manifest];
    if (targets.some((t) => /\.claude\/settings[\w.]*\.json/.test(t.v) && (t.dyn || resolve(t.v, cwd) === null))) {
      return block('disabling hooks is not allowed');
    }

    if (!ctx.unlocked) {
      const protectedWrite =
        outputs.some((o) => touches(o, cwd)) ||
        (!readOnly && (cwdProtected || targets.some((w) => touches(w, cwd) || (w.dyn && tainted))));
      if (protectedWrite) {
        return block('The command may modify a protected governance path. Only read-only commands may reference protected paths.');
      }
    }
    if ((cmd === 'cd' || cmd === 'pushd') && words[1]) {
      cwdProtected ||= touches(words[1], cwd) || (words[1].dyn && tainted);
      if (!words[1].dyn) cwd = words[1].v.startsWith('/') ? words[1].v : `${cwd}/${words[1].v}`;
    }
  }
  return null;
}

function isInspection(cmd, args, words) {
  const line = words.map((w) => w.v).join(' ');
  if (cmd === 'git') {
    const sub = args.find((a, i) => !a.startsWith('-') && !/^-[Cc]$/.test(args[i - 1] ?? ''));
    return INSPECT_GIT.has(sub);
  }
  if (cmd === 'find') return !/\s-(delete|exec|execdir|ok|okdir|fprint|fprintf|fls)\b/.test(line);
  if (cmd === 'sed') return !args.some((a) => /^(-[a-zA-Z]*i|--in-place)/.test(a));
  if (cmd === 'node' || cmd === 'pnpm') return INSPECT_SCRIPTS.some((re) => re.test(line));
  return INSPECT.has(cmd);
}

/** True when every command of the line only reads (inspection purpose) and no output is redirected to a file. */
export function isReadOnlyCommand(command) {
  return parseShell(command).every(({ words, redirects }) => {
    const [cmd = '', ...args] = words.map((w) => w.v);
    const writes = redirects.some((x) => /^(>|>>|>\||&>|&>>|<>|>&)$/.test(x.op) && x.v !== '/dev/null');
    return !writes && (words.length === 0 || isInspection(cmd, args, words));
  });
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
    const result = evaluateShell(command, ctx, block);
    if (result) return result;
    if (findSensitiveTerm(command, ctx.sensitiveTerms)) {
      return block('The command contains a term of the local sensitive-terms denylist (term not shown). The repository is public: use fictional data.');
    }
  }
  return { decision: 'allow' };
}
