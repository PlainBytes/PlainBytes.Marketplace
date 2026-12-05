// Reminds the agent to use the dev-workflow skill at the moments it tends to be skipped.
// Usage: node dev-workflow-hook.mjs session-start|plan-approved, with the hook's JSON input on stdin.
// Node built-ins only. Prints nothing, and exits 0, when there is nothing to say.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const PLAN_APPROVED = 'A plan was just approved. If it takes more than one commit, load the dev-workflow skill now and continue with item 2 of its section 1: break the plan into steps, ask the settings and write the progress file before writing any code. Skip this for a change that fits in one commit.';

/** The first step that isn't done, from a progress file's text, or null when every step is done. */
export function nextStep(text) {
  for (const m of text.matchAll(/^### (.+)\n(?:(?!### )[\s\S])*?^- Status: *(.+)$/gm)) {
    if (m[2].trim() !== 'done') return { title: m[1].trim(), status: m[2].trim() };
  }
  return null;
}

const git = (cwd, args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();

/** The progress file for the current branch in cwd, or null. */
export function progressFile(cwd) {
  try {
    const branch = git(cwd, ['branch', '--show-current']);
    if (!branch) return null;
    const common = git(cwd, ['rev-parse', '--git-common-dir']);
    const file = join(isAbsolute(common) ? common : join(cwd, common), 'plainbytes-dev', `${branch}.md`);
    return existsSync(file) ? file : null;
  } catch {
    return null;
  }
}

export function sessionStartMessage(cwd) {
  const file = progressFile(cwd);
  if (!file) return null;
  let text;
  try {
    text = readFileSync(file, 'utf8');
  } catch {
    return null;
  }
  const step = nextStep(text);
  if (!step) return null;
  return `This branch has a dev-workflow progress file at ${file}. The next step is "${step.title}" (${step.status}). Before working on this branch, load the dev-workflow skill and resume from that file, following its do, review and confirm loop for each step.`;
}

/** The hook output: Copilot CLI reads additionalContext at the top level, Claude Code under hookSpecificOutput. */
export function output(event, context, env = process.env) {
  if (env.COPILOT_CLI) return { additionalContext: context };
  return { hookSpecificOutput: { hookEventName: event, additionalContext: context } };
}

function readInput() {
  try {
    return JSON.parse(readFileSync(0, 'utf8') || '{}');
  } catch {
    return {};
  }
}

// Compared by path, not import.meta.main, so the hook still runs on Node before 24.2.
const isMain = (() => {
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
})();

if (isMain) {
  try {
    const mode = process.argv[2];
    const input = readInput();
    const cwd = typeof input.cwd === 'string' ? input.cwd : process.cwd();
    const [event, context] = mode === 'plan-approved'
      ? ['PostToolUse', PLAN_APPROVED]
      : mode === 'session-start' ? ['SessionStart', sessionStartMessage(cwd)] : [null, null];
    if (event && context) process.stdout.write(JSON.stringify(output(event, context)) + '\n');
  } catch {
    // A reminder is never worth disturbing the session for.
  }
}
