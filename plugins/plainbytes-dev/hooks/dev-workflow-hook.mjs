// Reminds the agent to use the dev-workflow or symphony skill at the moments it tends to be skipped.
// Usage: node dev-workflow-hook.mjs session-start|plan-approved, with the hook's JSON input on stdin.
// Node built-ins only. Prints nothing, and exits 0, when there is nothing to say.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const PLAN_APPROVED = 'A plan was just approved. If it takes more than one commit, load the dev-workflow skill now and continue with item 2 of its section 1: break the plan into steps, ask the settings and write the progress file before writing any code. If it splits into several issues or needs parallel agents, load the symphony skill instead and continue there. Skip both for a change that fits in one commit.';

/** The first step that isn't done, from a progress file's text, or null when every step is done. */
export function nextStep(text) {
  for (const m of text.matchAll(/^### (.+)\n(?:(?!### )[\s\S])*?^- Status: *(.+)$/gm)) {
    if (m[2].trim() !== 'done') return { title: m[1].trim(), status: m[2].trim() };
  }
  return null;
}

const git = (cwd, args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();

/** The current branch in cwd and the repo's plainbytes-dev folder, shared by every worktree, or null. */
export function where(cwd) {
  try {
    const branch = git(cwd, ['branch', '--show-current']);
    if (!branch) return null;
    const common = git(cwd, ['rev-parse', '--git-common-dir']);
    return { cwd, branch, dir: join(isAbsolute(common) ? common : join(cwd, common), 'plainbytes-dev') };
  } catch {
    return null;
  }
}

/** The progress file for the current branch, or null. */
export function progressFile(at) {
  if (!at) return null;
  const file = join(at.dir, `${at.branch}.md`);
  return existsSync(file) ? file : null;
}

/** The repo's default branch: origin's HEAD, then main or master if it exists locally, then main. */
function defaultBranch(cwd) {
  try {
    const name = git(cwd, ['symbolic-ref', '--short', 'refs/remotes/origin/HEAD']).replace(/^origin\//, '');
    if (name) return name;
  } catch {
    // origin has no HEAD: look for a local main or master.
  }
  for (const name of ['main', 'master']) {
    try {
      git(cwd, ['rev-parse', '--verify', '-q', `refs/heads/${name}`]);
      return name;
    } catch {
      // Not here: try the next name.
    }
  }
  return 'main';
}

/** The folder of the worktree that has branch checked out, or null. */
function worktreeOf(cwd, branch) {
  try {
    let path = null;
    for (const line of git(cwd, ['worktree', 'list', '--porcelain']).split('\n')) {
      if (line.startsWith('worktree ')) path = line.slice(9);
      else if (line === `branch refs/heads/${branch}`) return path;
    }
  } catch {
    // Without the list, the message names the branch only.
  }
  return null;
}

/**
 * The symphony epic the current branch belongs to, or null: a state file whose integration branch is the
 * current branch (main with PR per item), or with a work item not done on it, while the epic has work left.
 * parseState comes from the symphony skill's own script, found next to this hook, so both read the format alike.
 */
export async function symphonyEpic(at) {
  if (!at) return null;
  try {
    const dir = join(at.dir, 'symphony');
    if (!existsSync(dir)) return null;
    const { parseState } = await import(new URL('../skills/symphony/scripts/state.mjs', import.meta.url).href);
    let main = null;
    for (const name of readdirSync(dir).filter((n) => n.endsWith('.md')).sort()) {
      const file = join(dir, name);
      let state;
      try {
        state = parseState(readFileSync(file, 'utf8'));
      } catch {
        continue;
      }
      if (!state.items.some((it) => it.status !== 'done')) continue;
      const declared = state.header.get('Integration branch') ?? '';
      const perItem = (state.settings.get('Integration') ?? '').replace(/`/g, '').trim().toLowerCase() === 'pr per item' || declared.toLowerCase() === 'none';
      const coordinator = perItem ? (main ??= defaultBranch(at.cwd)) : declared || null;
      const item = state.items.find((it) => it.status !== 'done' && it.branch === at.branch) ?? null;
      if (item || coordinator === at.branch) return { file, state, item, coordinator, perItem };
    }
  } catch {
    // A missing or broken symphony script, or an unreadable folder, means there is nothing to point to.
  }
  return null;
}

function symphonyMessage(at, epic, progress) {
  const { file, state, item, coordinator, perItem } = epic;
  const name = state.title ? `epic "${state.title}"` : 'a symphony epic';
  if (item) {
    const path = coordinator && worktreeOf(at.cwd, coordinator);
    const place = path ? `the checkout at ${path}, on ${coordinator}` : coordinator ? `a checkout of ${coordinator}` : 'its own checkout';
    return `This branch builds work item ${item.num}. ${item.title} (${item.status}) of the symphony ${name}. Its state file is at ${file}. The coordinator runs in ${place}${perItem ? ', since work items have their own pull requests' : ''}: resume the epic there, with the symphony skill. In this worktree, continue this work item's steps only if the coordinator has no worker on it, with the dev-workflow skill's do, review and confirm loop. Report each step's result to the coordinator instead of writing a progress file, and don't edit the state file or the shared files it lists.`;
  }
  const done = state.items.filter((it) => it.status === 'done').length;
  const role = perItem ? `the coordinator's branch for the symphony ${name}, whose work items have their own pull requests` : `the integration branch of the symphony ${name}`;
  const also = progress ? ` A dev-workflow progress file for this branch is at ${progress}, but the state file leads: the epic's work items and steps are tracked there.` : '';
  return `This branch is ${role}, with ${done} of ${state.items.length} work items done. Its state file is at ${file}. Before working on this branch, load the symphony skill and resume from that file, as its Resuming section says.${also}`;
}

export async function sessionStartMessage(cwd) {
  const at = where(cwd);
  const progress = progressFile(at);
  const epic = await symphonyEpic(at);
  if (epic) return symphonyMessage(at, epic, progress);
  if (!progress) return null;
  let text;
  try {
    text = readFileSync(progress, 'utf8');
  } catch {
    return null;
  }
  const step = nextStep(text);
  if (!step) return null;
  return `This branch has a dev-workflow progress file at ${progress}. The next step is "${step.title}" (${step.status}). Before working on this branch, load the dev-workflow skill and resume from that file, following its do, review and confirm loop for each step.`;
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
      : mode === 'session-start' ? ['SessionStart', await sessionStartMessage(cwd)] : [null, null];
    if (event && context) process.stdout.write(JSON.stringify(output(event, context)) + '\n');
  } catch {
    // A reminder is never worth disturbing the session for.
  }
}
