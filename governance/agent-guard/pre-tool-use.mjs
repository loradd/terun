#!/usr/bin/env node
// Claude Code PreToolUse hook. Exit code 2 blocks the tool call and shows stderr to the agent.
import { evaluate } from './core.mjs';
import { loadContext } from './config.mjs';

let raw = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => (raw += chunk));
process.stdin.on('end', () => {
  let event;
  try {
    event = JSON.parse(raw);
  } catch {
    process.stderr.write('agent-guard: could not parse hook input; blocking to stay safe.\n');
    process.exit(2);
  }
  const ctx = loadContext();
  if (ctx.unlocked) process.stderr.write('agent-guard: governance UNLOCKED for this session by a human.\n');
  const result = evaluate(event, ctx);
  if (result.decision === 'block') {
    process.stderr.write(`agent-guard: blocked. ${result.reason}\n`);
    process.exit(2);
  }
  process.exit(0);
});
