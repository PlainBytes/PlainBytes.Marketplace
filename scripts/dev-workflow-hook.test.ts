import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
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

test('session start is silent without a progress file, when every step is done, or outside git', () => {
  assert.equal(run('session-start', repo('feature/4-y')), '');
  assert.equal(run('session-start', repo('feature/3-x', progress('done', 'done'))), '');
  assert.equal(run('session-start', mkdtempSync(join(tmpdir(), 'pb-nogit-'))), '');
  assert.equal(sessionStartMessage(repo('main')), null);
  const unreadable = repo('feature/5-z');
  mkdirSync(join(unreadable, '.git/plainbytes-dev/feature/5-z.md'), { recursive: true });
  assert.equal(run('session-start', unreadable), '');
});

test('an approved plan always gets the reminder', () => {
  const out = JSON.parse(run('plan-approved', mkdtempSync(join(tmpdir(), 'pb-nogit-'))));
  assert.deepEqual(out, { hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: PLAN_APPROVED } });
  assert.match(PLAN_APPROVED, /more than one commit/);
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
