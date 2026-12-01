// Pure decision logic of the agent guard (design D19: minimal local guard, guarantees on the server).
// No I/O here: everything is passed in. Used by the PreToolUse hook (pre-tool-use.mjs), covered by core.test.mjs.
// The guard only prevents accidents and well-meant shortcuts; everything not listed here is allowed.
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

/** Literal tokens used to spot protected paths inside globs or partially unknown shell words. */
export function protectedTokens(patterns) {
  return patterns.map((g) => g.replace(/\/?\*\*.*$/, '').replace(/\*.*$/, '')).filter(Boolean);
}

/** True when `text` contains a protected token as a path component (not inside a longer name). */
function mentionsProtected(text, patterns) {
  return protectedTokens(patterns).some((t) =>
    new RegExp(`(^|[^\\w.-])${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^\\w.-])`).test(text),
  );
}

// ---- File-changing commands (path protection) ---------------------------------------------------

/** Brace expansion: `gov{ernance,}` → `governance`, `gov`; null above `limit` words. */
function expandBraces(v, limit = 256) {
  let words = [v];
  for (;;) {
    let expanded = false;
    words = words.flatMap((w) => {
      const m = /^(.*?)\{([^{}]*,[^{}]*)\}(.*)$/.exec(w);
      if (!m) return [w];
      expanded = true;
      return m[2].split(',').map((x) => `${m[1]}${x}${m[3]}`);
    });
    if (words.length > limit) return null;
    if (!expanded) return words;
  }
}

const operands = (words) => {
  const end = words.findIndex((w) => w.v === '--');
  const before = end < 0 ? words : words.slice(0, end);
  return [...before.filter((w) => !w.v.startsWith('-')), ...(end < 0 ? [] : words.slice(end + 1))];
};
/** Targets whose whole tree is changed: they also count when a protected path lies beneath them. */
const tree = (words) => words.map((w) => ({ ...w, tree: true }));
const RECURSIVE = /^(-[a-zA-Z]*[rRa][a-zA-Z]*|--recursive|--archive)$/;
/** `cp`, `ln`, `install`, `mv`: destination, files created in it, whole destination if recursive, `mv` sources. */
const copies = (moves) => (words) => {
  const t = words.findIndex((w) => w.v === '-t' || w.v === '--target-directory');
  const long = words.find((w) => w.v.startsWith('--target-directory='));
  let dest = t >= 0 ? words[t + 1] : long ? { ...long, v: long.v.slice('--target-directory='.length) } : undefined;
  let sources = operands(words).filter((w) => w !== dest);
  if (!dest) [dest, sources] = [sources.at(-1), sources.slice(0, -1)];
  if (!dest) return [];
  const inside = sources.map((s) => ({ ...dest, v: `${dest.v}/${s.v.split('/').filter(Boolean).pop() ?? ''}`, dyn: dest.dyn || s.dyn }));
  const recursive = words.some((w) => RECURSIVE.test(w.v)) ? tree([dest]) : [];
  return [dest, ...inside, ...recursive, ...(moves ? tree(sources) : [])];
};
const removes = (words) => tree(operands(words));
/** Commands that change the files named by their operands, and which operands are written. */
const FILE_COMMANDS = {
  rm: removes, rmdir: removes, unlink: removes, shred: removes, chmod: removes, chown: removes,
  tee: operands, touch: operands, mkdir: operands, truncate: operands,
  cp: copies(false), ln: copies(false), install: copies(false), mv: copies(true),
  sed: (words) => (words.some((w) => /^(-[a-zA-Z]*i|--in-place)/.test(w.v)) ? operands(words) : []),
  dd: (words) => words.filter((w) => w.v.startsWith('of=')).map((w) => ({ ...w, v: w.v.slice(3) })),
};
/** `git checkout|restore|rm|mv` overwrite or remove the paths they name, relative to `-C` directories. */
function gitPathTargets(args) {
  let i = 0;
  let base = null;
  while (i < args.length && args[i].v.startsWith('-')) {
    if (args[i].v === '-C' && args[i + 1]) {
      const d = args[i + 1];
      base = d.v.startsWith('/') || !base ? { ...d } : { ...d, v: `${base.v}/${d.v}`, dyn: base.dyn || d.dyn };
    }
    i += /^-[Cc]$/.test(args[i].v) ? 2 : 1;
  }
  const sub = args[i]?.v;
  const rest = args.slice(i + 1);
  if (!['restore', 'rm', 'mv', 'checkout'].includes(sub)) return [];
  // Only the index changes (`git restore --staged`, `git rm --cached`) when every option before `--` is known.
  const dash = rest.findIndex((w) => w.v === '--');
  const options = (dash < 0 ? rest : rest.slice(0, dash)).map((w) => w.v).filter((v) => v.startsWith('-'));
  const index = { restore: [/^(-S|--staged)$/, /^(-S|--staged|-q|--quiet|-s|--source=.*)$/], rm: [/^--cached$/, /^(--cached|-r|-q|--quiet|--ignore-unmatch)$/] }[sub];
  if (index && options.some((o) => index[0].test(o)) && options.every((o) => index[1].test(o))) return [];
  // Every operand may be a path (`git checkout CLAUDE.md`); branch names resolve to unprotected paths.
  const paths = operands(rest);
  // Pathspec magic (`:(top)`, `:!`, `:^`) and pathspec files cannot be resolved: always a protected target.
  const magic = rest.filter((w) => /^:[(!^]/.test(w.v) || w.v.startsWith('--pathspec-from-file'));
  return [...tree(paths), ...magic.map((w) => ({ ...w, magic: true }))].map((w) => {
    if (w.v.startsWith(':/')) return { ...w, v: w.v.slice(2), top: true, git: true }; // relative to the root
    return base && !w.v.startsWith('/') ? { ...w, v: `${base.v}/${w.v}`, dyn: w.dyn || base.dyn, git: true } : { ...w, git: true };
  });
}

// ---- Denylist (D19) -------------------------------------------------------------------------------

const PROTECTED_BRANCHES = new Set(['main', 'master', 'beta', 'stable']);
/** `git commit` options whose value is a message, never an option. */
const COMMIT_MESSAGE = /^(-m|--message|-[a-zA-Z]*m)$/;

const MERGE = 'merging or reviewing pull requests is reserved to humans';

function checkGit(words, block) {
  let i = 0;
  while (words[i]?.startsWith('-')) {
    if (/^-[Cc]$/.test(words[i])) i++;
    if (/core\.hookspath/i.test(words[i])) return block('disabling hooks is not allowed');
    i++;
  }
  const [sub, ...rest] = words.slice(i);
  const options = [];
  for (let j = 0; j < rest.length; j++) {
    options.push(rest[j]);
    if (sub === 'commit' && COMMIT_MESSAGE.test(rest[j])) j++;
  }
  // git accepts unique prefixes of long options (`--no-veri`).
  const abbrev = (o, full, min) => o.length >= min && full.startsWith(o.split('=')[0]);
  if (options.some((o) => abbrev(o, '--no-verify', 6))) return block('skipping git hooks (--no-verify) is not allowed');
  if (sub === 'commit' && options.some((o) => /^-[a-zA-Z]*n/.test(o) && !o.startsWith('--'))) {
    return block('skipping git hooks (commit -n) is not allowed');
  }
  if (sub === 'config' && options.some((o) => /core\.hookspath/i.test(o))) return block('disabling hooks is not allowed');
  if (sub !== 'push') return null;
  const refspecs = [];
  for (const o of options) {
    if (/^(--for|-f$|-[a-z]*f|\+)/.test(o)) return block('force push is not allowed');
    if (['--mirror', '--all', '--branches'].some((f) => abbrev(o, f, 4))) return block('pushing every branch includes protected branches; name one branch');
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

const HTTP_CLIENTS = new Set(['curl', 'wget', 'http', 'https', 'httpie', 'xh', 'xhs']);
/** Any HTTP client (curl, wget, ...) sending credentials to the GitHub API. */
function checkHttpCredentials(words, block) {
  const toGitHub = words.some((w) => /api\.github\.com/.test(w));
  const auth = words.some((w) =>
    /^(--header=|-H\s*)?authorization:|gh auth token|\$\{?(GH_TOKEN|GITHUB_TOKEN)\b|^--oauth2-bearer$|^(-u|--user)(=|$)|^-u\S/i.test(w),
  );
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
    } else if (/^(-H|--header|-q|--jq|-t|--template|--hostname|-p|--preview|--cache)$/.test(w)) i++;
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

function checkAssignment(name, value, block) {
  if (name === 'TERUN_GOVERNANCE_UNLOCK') return block('only a human can unlock governance, when starting the agent session');
  if ((name === 'LEFTHOOK' || name === 'HUSKY') && /^(0|false)$/i.test(value)) return block('disabling hooks is not allowed');
  if (name === 'LEFTHOOK_EXCLUDE' || name === 'LEFTHOOK_SKIP') return block('disabling hooks is not allowed');
  return null;
}

// ---- Shell commands -------------------------------------------------------------------------------

const SHELLS = new Set(['sh', 'bash', 'zsh', 'dash', 'ksh', 'eval']);
/** Words that run the command after them: the guard judges that command. */
const WRAPPERS = new Set(['nohup', 'time', 'command', 'exec', 'builtin', 'nice', 'xargs', 'env', 'timeout', 'sudo',
  'if', 'then', 'else', 'elif', 'while', 'until', 'do', '!', '{', '}']);
/** A wrapper option followed by its value (`xargs -P 4`, `nice -n 5`, `timeout 60`). */
const WRAPPER_VALUE = /^(-[PnLIdEsa]|--max-procs|--max-args|timeout)$/;
const OUTPUT = /^(>|>>|>\||&>|&>>|<>|>&)$/;

/**
 * Evaluates a shell command line command by command: the denylist always applies; without the human unlock,
 * redirections and file-changing commands may not target protected paths. Everything else is allowed.
 * Text (messages, heredoc bodies, code given to interpreters) is never read as a path.
 */
function evaluateShell(command, ctx, block) {
  const resolve = (v, cwd) => toRepoRelative(v.startsWith('/') ? v : `${cwd}/${v}`, ctx.root);
  const tokens = protectedTokens(ctx.patterns);
  const absolute = (v, cwd) => (v.startsWith('/') ? v : `${cwd}/${v}`);
  /** The repository root or one of its ancestors (`rm -rf ..`, `rm -rf /`). */
  const ancestor = (abs) => {
    const a = toRepoRelative(abs, '/');
    return a !== null && `${ctx.root.replace(/\/$/, '')}/`.startsWith(a === '' ? '/' : `/${a}/`);
  };
  const touchesPath = (v, cwd, isTree) => {
    const rel = resolve(v, cwd);
    if (isProtectedPath(rel, ctx.patterns) || isProtectedPath(`${rel}/`, ctx.patterns)) return true;
    if (!isTree) return false;
    return rel === null ? ancestor(absolute(v, cwd)) : rel === '' || tokens.some((t) => t.startsWith(`${rel}/`));
  };
  /** A shell glob matches a protected path, or lies inside one; git pathspec globs also match across `/`. */
  const touchesGlob = (v, cwd, isTree, git) => {
    const segs = v.split('/');
    const k = segs.findIndex((x) => /[*?[]/.test(x));
    const fixed = segs.slice(0, k).join('/') || (v.startsWith('/') ? '/' : '.');
    if (touchesPath(fixed, cwd, git)) return true;
    const base = resolve(fixed, cwd);
    if (base === null) return isTree && ancestor(absolute(fixed, cwd));
    const res = segs.slice(k).map((x) => {
      const body = x.replace(/[.+^${}()|\\]/g, '\\$&').replace(/\[!/g, '[^').replace(/\*/g, '[^/]*').replace(/\?/g, '[^/]');
      return new RegExp(`^${body}$`);
    });
    return tokens.some((t) => {
      const rest = base === '' ? t : t.startsWith(`${base}/`) ? t.slice(base.length + 1) : null;
      if (rest === null) return false;
      const ts = rest.split('/');
      const n = Math.min(ts.length, res.length);
      return res.slice(0, n).every((re, i) => re.test(ts[i])) && (res.length >= ts.length || isTree);
    });
  };
  let budget = 4096; // expanded brace words per command line
  const touches = (word, cwd) => {
    if (word.magic || (word.brace && word.literalBrace)) return true; // cannot be judged reliably
    if (word.dyn || word.v.startsWith('~')) return mentionsProtected(word.v, ctx.patterns);
    const at = word.top ? ctx.root : cwd;
    const expanded = word.quoted && !word.brace ? [word.v] : expandBraces(word.v);
    budget -= expanded?.length ?? 0;
    if (expanded === null || budget < 0) return true; // too many words to judge
    return expanded.some((v) =>
      /[*?[]/.test(v) ? touchesGlob(v, at, Boolean(word.tree), Boolean(word.git)) : touchesPath(v, at, Boolean(word.tree)),
    );
  };
  let cwd = ctx.root;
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
    }
    if (args.includes('uninstall') && words.some((w) => w.v === 'lefthook')) return block('disabling hooks is not allowed');
    const denied =
      (cmd === 'git' && checkGit(args, block)) ||
      (cmd === 'gh' && checkGh(args, block)) ||
      (HTTP_CLIENTS.has(cmd) && checkHttpCredentials(args, block));
    if (denied) return denied;

    // Shell code is judged like the command line itself: `bash -c`, `eval`, heredocs fed to a shell.
    if (SHELLS.has(cmd)) {
      const inline = cmd === 'eval' ? [args.join(' ')] : args.includes('-c') ? [args[args.indexOf('-c') + 1] ?? ''] : [];
      for (const code of [...bodies, ...inline]) {
        const nested = evaluateShell(code, ctx, block);
        if (nested) return nested;
      }
    }

    const targets = [
      ...redirects.filter((x) => OUTPUT.test(x.op)),
      ...(FILE_COMMANDS[cmd]?.(words.slice(1)) ?? []),
      ...(cmd === 'git' ? gitPathTargets(words.slice(1)) : []),
    ];
    // Claude Code settings outside the repository (user level) could disable the hooks.
    if (targets.some((t) => /\.claude\/settings[\w.]*\.json/.test(t.v) && (t.dyn || resolve(t.v, cwd) === null))) {
      return block('disabling hooks is not allowed');
    }
    if (!ctx.unlocked && targets.some((t) => touches(t, cwd))) {
      return block('The command may modify a protected governance path. Agents cannot modify it; describe the change for a human code owner instead.');
    }
    if ((cmd === 'cd' || cmd === 'pushd') && words[1] && !words[1].dyn) {
      cwd = words[1].v.startsWith('/') ? words[1].v : `${cwd}/${words[1].v}`;
    }
  }
  return null;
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
