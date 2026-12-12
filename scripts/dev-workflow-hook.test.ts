import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { nextStep, output, PLAN_APPROVED, sessionStartMessage } from '../plugins/plainbytes-dev/hooks/dev-workflow-hook.mjs';

const pluginDir = new URL('../plugins/plainbytes-dev/', import.meta.url).pathname;
const script = join(pluginDir, 'hooks/dev-workflow-hook.mjs');

const progress = (s1: string, s2: string) => `# X\n\nBranch: feature/3-x\n\n## Steps\n\n### 1. Add the loader\n\n- Status: ${s1}\n- Commit:\n\n### 2. Validate the config\n\n- Status: ${s2}\n- Commit:\n`;

function repo(branch: string, file?: string): string {
  const dir = mkdtempSync(join(tmpdir(), 'pb-hook-'));
  const git = (...a: string[]) => execFileSync('git', a, { cwd: dir, stdio: 'ignore' });
  git('init', '-q', '-b', 'main');
  git('-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-q', '--allow-empty', '-m', 'Init');
  if (branch !== 'main') git('switch', '-qc', branch);
  if (file !== undefined) {
    mkdirSync(join(dir, '.git/plainbytes-dev', branch, '..'), { recursive: true });
    writeFileSync(join(dir, '.git/plainbytes-dev', `${branch}.md`), file);
  }
  return dir;
}

const state = (s1: string, s2: string, branch2 = 'feature/122-invite') => `# Workspaces

Integration branch: feature/120-workspaces
Parent issue: #120
Pull request: none

## Settings

- Parallel work items: 2

## Overview

<!-- overview:start -->
\`\`\`text
### 9. Not a work item
- Status: todo
\`\`\`
<!-- overview:end -->

## Work items

### 1. Workspace model

- Status: ${s1}
- Issue: #121
- Branch: feature/121-workspace-model

#### 1. Add the table

- Status: done
- Commit: abc1234

### 2. Invite members

- Status: ${s2}
- Issue: #122
- Branch: ${branch2}

#### 1. Send the invitation

- Status: todo
- Commit:
`;

function epic(dir: string, text: string, name = 'workspaces'): void {
  mkdirSync(join(dir, '.git/plainbytes-dev/symphony'), { recursive: true });
  writeFileSync(join(dir, '.git/plainbytes-dev/symphony', `${name}.md`), text);
}

const run = (mode: string, cwd: string, env: Record<string, string> = {}) =>
  execFileSync('node', [script, mode], { input: JSON.stringify({ cwd }), encoding: 'utf8', env: { ...process.env, COPILOT_CLI: '', ...env } });

test('nextStep finds the first step that is not done', () => {
  assert.deepEqual(nextStep(progress('done', 'review 2/3')), { title: '2. Validate the config', status: 'review 2/3' });
  assert.deepEqual(nextStep(progress('doing', 'todo')), { title: '1. Add the loader', status: 'doing' });
  assert.equal(nextStep(progress('done', 'done')), null);
});

test('session start points at the progress file of the current branch', () => {
  const dir = repo('feature/3-x', progress('done', 'todo'));
  const out = JSON.parse(run('session-start', dir));
  assert.equal(out.hookSpecificOutput.hookEventName, 'SessionStart');
  assert.match(out.hookSpecificOutput.additionalContext, /dev-workflow/);
  assert.match(out.hookSpecificOutput.additionalContext, /2\. Validate the config/);
  assert.match(out.hookSpecificOutput.additionalContext, /plainbytes-dev\/feature\/3-x\.md/);
});

test('session start is silent without a progress file, when every step is done, or outside git', async () => {
  assert.equal(run('session-start', repo('feature/4-y')), '');
  assert.equal(run('session-start', repo('feature/3-x', progress('done', 'done'))), '');
  assert.equal(run('session-start', mkdtempSync(join(tmpdir(), 'pb-nogit-'))), '');
  assert.equal(await sessionStartMessage(repo('main')), null);
  const unreadable = repo('feature/5-z');
  mkdirSync(join(unreadable, '.git/plainbytes-dev/feature/5-z.md'), { recursive: true });
  assert.equal(run('session-start', unreadable), '');
});

test('an approved plan always gets the reminder', () => {
  const out = JSON.parse(run('plan-approved', mkdtempSync(join(tmpdir(), 'pb-nogit-'))));
  assert.deepEqual(out, { hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: PLAN_APPROVED } });
  assert.match(PLAN_APPROVED, /more than one commit/);
  assert.match(PLAN_APPROVED, /symphony/);
});

test('Copilot CLI gets additionalContext at the top level', () => {
  assert.deepEqual(output('SessionStart', 'x', { COPILOT_CLI: '1' }), { additionalContext: 'x' });
  const dir = repo('feature/3-x', progress('todo', 'todo'));
  assert.match(JSON.parse(run('session-start', dir, { COPILOT_CLI: '1' })).additionalContext, /dev-workflow/);
});

test('hooks.json runs the script with node for both events', () => {
  const hooks = JSON.parse(readFileSync(join(pluginDir, 'hooks/hooks.json'), 'utf8')).hooks;
  assert.match(hooks.SessionStart[0].matcher, /compact/);
  assert.equal(hooks.PostToolUse[0].matcher, 'ExitPlanMode');
  for (const h of [hooks.SessionStart[0].hooks[0], hooks.PostToolUse[0].hooks[0]])
    assert.match(h.command, /^node "\$\{CLAUDE_PLUGIN_ROOT\}\/hooks\/dev-workflow-hook\.mjs" (session-start|plan-approved)$/);
});

test('session start on an integration branch points at the symphony state file', () => {
  const dir = repo('feature/120-workspaces');
  epic(dir, state('done', 'in progress').replace(/\n/g, '\r\n'));
  const ctx = JSON.parse(run('session-start', dir)).hookSpecificOutput.additionalContext;
  assert.match(ctx, /load the symphony skill/);
  assert.match(ctx, /integration branch of the symphony epic "Workspaces"/);
  assert.match(ctx, /1 of 2 work items done/);
  assert.match(ctx, /plainbytes-dev\/symphony\/workspaces\.md/);
  assert.match(ctx, /Resuming/);
});

test('a work item worktree is told to build its steps and leave the epic to the coordinator', async () => {
  const dir = repo('feature/120-workspaces');
  epic(dir, state('done', 'in progress'));
  const tree = join(mkdtempSync(join(tmpdir(), 'pb-tree-')), 'w');
  execFileSync('git', ['worktree', 'add', '-q', '-b', 'feature/122-invite', tree], { cwd: dir, stdio: 'ignore' });
  const ctx = JSON.parse(run('session-start', tree)).hookSpecificOutput.additionalContext;
  assert.match(ctx, /This branch builds work item 2\. Invite members \(in progress\) of the symphony epic "Workspaces"/);
  assert.ok(ctx.includes(`the checkout at ${dir}, on feature/120-workspaces`), ctx);
  assert.match(ctx, /resume the epic there/);
  assert.match(ctx, /do, review and confirm loop/);
  assert.match(ctx, /don't edit the state file or the shared files/);
  assert.match(ctx, /only if the coordinator has no worker on it/);
  assert.match(ctx, /Report each step's result to the coordinator instead of writing a progress file/);
  assert.doesNotMatch(ctx, /load the symphony skill and resume from that file/);
  assert.match(await sessionStartMessage(tree) ?? '', /builds work item 2/);
});

test('with PR per item, main gets the coordinator reminder and an item branch names main', () => {
  const perItem = (s: string) => s.replace('Integration branch: feature/120-workspaces', 'Integration branch: none');
  const dir = repo('main');
  epic(dir, perItem(state('done', 'in progress')));
  const ctx = JSON.parse(run('session-start', dir)).hookSpecificOutput.additionalContext;
  assert.match(ctx, /coordinator's branch for the symphony epic "Workspaces"/);
  assert.match(ctx, /load the symphony skill/);
  const item = repo('feature/122-invite');
  epic(item, perItem(state('done', 'in progress')));
  assert.match(run('session-start', item), /coordinator runs in a checkout of main, since work items have their own pull requests/);
});

test('session start ignores a finished epic, done work items and other branches', () => {
  const done = repo('feature/120-workspaces');
  epic(done, state('done', 'done'));
  assert.equal(run('session-start', done), '');
  const other = repo('feature/7-other');
  epic(other, state('done', 'todo'));
  assert.equal(run('session-start', other), '');
  const merged = repo('feature/121-workspace-model');
  epic(merged, state('done', 'in progress'));
  assert.equal(run('session-start', merged), '');
  const unreadable = repo('feature/120-workspaces');
  mkdirSync(join(unreadable, '.git/plainbytes-dev/symphony/broken.md'), { recursive: true });
  assert.equal(run('session-start', unreadable), '');
});

test('fenced text, extra sections and repeated fields do not confuse the match', () => {
  const dir = repo('feature/9-fake');
  const text = state('done', 'in progress')
    .replace('Pull request: none', 'Pull request: none\n\n```text\nIntegration branch: feature/9-fake\n```')
    .replace('- Branch: feature/122-invite', '- Branch: feature/122-invite\n- Branch: feature/9-fake')
    + '\n## Notes\n\n### 5. Not a work item\n\n- Status: todo\n- Branch: feature/9-fake\n';
  epic(dir, text);
  assert.equal(run('session-start', dir), '');
});

test('a symphony state file wins over a progress file for the same branch, and names it', () => {
  const dir = repo('feature/120-workspaces', progress('done', 'todo'));
  epic(dir, state('done', 'in progress'));
  const ctx = JSON.parse(run('session-start', dir)).hookSpecificOutput.additionalContext;
  assert.match(ctx, /load the symphony skill/);
  assert.match(ctx, /progress file for this branch is at .*plainbytes-dev\/feature\/120-workspaces\.md/);
  assert.doesNotMatch(ctx, /load the dev-workflow skill/);
  epic(dir, state('done', 'done'));
  assert.match(run('session-start', dir), /load the dev-workflow skill/);
});

test('the Integration setting alone makes an epic PR per item, and a missing integration branch matches nothing', () => {
  const perItem = repo('main');
  epic(perItem, state('done', 'in progress').replace('Integration branch: feature/120-workspaces\n', '').replace('- Parallel work items: 2', '- Parallel work items: 2\n- Integration: PR per item'));
  assert.match(run('session-start', perItem), /coordinator's branch for the symphony epic/);
  const missing = repo('main');
  epic(missing, state('done', 'in progress').replace('Integration branch: feature/120-workspaces\n', ''));
  assert.equal(run('session-start', missing), '');
});

test('PR per item uses a local master when origin has no HEAD and there is no main', () => {
  const dir = repo('master');
  execFileSync('git', ['branch', '-qD', 'main'], { cwd: dir });
  execFileSync('git', ['config', 'init.defaultBranch', 'trunk'], { cwd: dir });
  epic(dir, state('done', 'in progress').replace('Integration branch: feature/120-workspaces', 'Integration branch: none'));
  assert.match(run('session-start', dir), /coordinator's branch/);
});

test('the hook stays silent when the symphony script is missing', () => {
  const plugin = mkdtempSync(join(tmpdir(), 'pb-plugin-'));
  cpSync(join(pluginDir, 'hooks'), join(plugin, 'hooks'), { recursive: true });
  const dir = repo('feature/120-workspaces');
  epic(dir, state('done', 'in progress'));
  const res = spawnSync('node', [join(plugin, 'hooks/dev-workflow-hook.mjs'), 'session-start'], { input: JSON.stringify({ cwd: dir }), encoding: 'utf8', env: { ...process.env, COPILOT_CLI: '' } });
  assert.equal(res.status, 0);
  assert.equal(res.stdout, '');
});
