// Minimal POSIX shell lexer for the agent guard. Pure, no I/O.
// Splits a command line into simple commands with their words, redirections and heredoc/here-string
// bodies, so the guard can tell command words from text and judge each command on its own.
// Commands inside $(...), `...`, <(...) and >(...) are returned as commands too.
// Known limits: no alias, function or variable resolution; `case` patterns are not parsed.

const OPERATORS = ['&&', '||', ';;', '|&', ';', '|', '&', '(', ')'];
const REDIRECTS = ['<<<', '<<-', '&>>', '<<', '>>', '>|', '<>', '&>', '>&', '<&', '<', '>'];

/**
 * @typedef {{v: string, dyn: boolean, quoted?: boolean, brace?: boolean}} Word  `dyn`: contains an expansion whose value is unknown;
 *   `quoted`: part of the word was quoted; `brace`: the word has an unquoted `{` (brace expansion applies);
 *   `literalBrace`: a quoted or escaped `{`, `}` or `,`
 * @typedef {{words: Word[], redirects: Array<{op: string} & Word>, bodies: string[]}} SimpleCommand
 * @returns {SimpleCommand[]}
 */
export function parseShell(src) {
  return lex(src, 0, false).commands;
}

function lex(src, start, nested) {
  const commands = [];
  let cmd = { words: [], redirects: [], bodies: [] };
  let word = null;
  let pendingOp = null;
  let depth = 0;
  const pendingHeredocs = [];

  const endWord = () => {
    if (word === null) return;
    if (pendingOp === '<<' || pendingOp === '<<-') {
      pendingHeredocs.push({ cmd, delim: word.v, strip: pendingOp === '<<-' });
    } else if (pendingOp === '<<<') cmd.bodies.push(word.v);
    else if (pendingOp) cmd.redirects.push({ op: pendingOp, ...word });
    else cmd.words.push(word);
    pendingOp = null;
    word = null;
  };
  const endCommand = () => {
    endWord();
    if (cmd.words.length || cmd.redirects.length || cmd.bodies.length) commands.push(cmd);
    cmd = { words: [], redirects: [], bodies: [] };
  };
  const append = (s, dyn = false, brace = false) => {
    word ??= { v: '', dyn: false };
    word.v += s;
    word.dyn ||= dyn;
    if (brace) word.brace = true;
  };
  /** Quoted or escaped text; `literalBrace` marks a quoted or escaped `{`, `}` or `,`. */
  const literal = (s) => {
    append(s);
    if (/[{},]/.test(s)) word.literalBrace = true;
  };
  const substitution = (i, skip) => {
    const inner = lex(src, i + skip, true);
    commands.push(...inner.commands);
    append(src.slice(i, inner.end), true);
    return inner.end;
  };
  const dollar = (i) => {
    if (src[i + 1] === '(') return substitution(i, 2);
    if (src[i + 1] === '{') {
      const end = src.indexOf('}', i);
      append(src.slice(i, end < 0 ? src.length : end + 1), true);
      return end < 0 ? src.length : end + 1;
    }
    const m = /^\$([A-Za-z_][A-Za-z0-9_]*|[0-9#?@*$!-])?/.exec(src.slice(i));
    append(m[0], m[0].length > 1);
    return i + m[0].length;
  };
  const backtick = (i) => {
    let end = src.indexOf('`', i + 1);
    if (end < 0) end = src.length;
    commands.push(...lex(src.slice(i + 1, end), 0, false).commands);
    append(src.slice(i, end + 1), true);
    return end + 1;
  };

  let i = start;
  while (i < src.length) {
    const c = src[i];
    if (c === '\n') {
      endCommand();
      i++;
      for (const h of pendingHeredocs.splice(0)) {
        const lines = [];
        while (i < src.length) {
          let end = src.indexOf('\n', i);
          if (end < 0) end = src.length;
          const line = h.strip ? src.slice(i, end).replace(/^\t+/, '') : src.slice(i, end);
          i = end + 1;
          if (line === h.delim) break;
          lines.push(line);
        }
        h.cmd.bodies.push(lines.join('\n'));
      }
    } else if (c === ' ' || c === '\t') {
      endWord();
      i++;
    } else if (c === '#' && word === null) {
      while (i < src.length && src[i] !== '\n') i++;
    } else if (c === '\\') {
      if (src[i + 1] !== '\n') literal(src[i + 1] ?? '');
      i += 2;
    } else if (c === "'") {
      let end = src.indexOf("'", i + 1);
      if (end < 0) end = src.length;
      literal(src.slice(i + 1, end));
      word.quoted = true;
      i = end + 1;
    } else if (c === '"') {
      append('');
      word.quoted = true;
      i++;
      while (i < src.length && src[i] !== '"') {
        if (src[i] === '\\' && '"\\$`\n'.includes(src[i + 1])) {
          literal(src[i + 1]);
          i += 2;
        } else if (src[i] === '$') i = dollar(i);
        else if (src[i] === '`') i = backtick(i);
        else literal(src[i++]);
      }
      i++;
    } else if (c === '$') {
      i = dollar(i);
    } else if (c === '`') {
      i = backtick(i);
    } else if ((c === '<' || c === '>') && src[i + 1] === '(') {
      i = substitution(i, 2);
    } else {
      const redirect = REDIRECTS.find((r) => src.startsWith(r, i));
      const operator = OPERATORS.find((o) => src.startsWith(o, i));
      if (redirect) {
        if (word && /^\d+$/.test(word.v) && !word.dyn && !pendingOp) word = null; // file descriptor
        endWord();
        i += redirect.length;
        const dup = /^\s*(\d+|-)(?=[\s;&|)]|$)/.exec(src.slice(i));
        if ((redirect === '>&' || redirect === '<&') && dup) i += dup[0].length;
        else pendingOp = redirect;
      } else if (operator) {
        if (operator === ')' && nested && depth === 0) {
          endCommand();
          return { commands, end: i + 1 };
        }
        if (operator === '(') depth++;
        if (operator === ')') depth--;
        endCommand();
        i += operator.length;
      } else {
        if (c === '{') append('', false, true);
        append(src[i++]);
      }
    }
  }
  endCommand();
  return { commands, end: src.length };
}
