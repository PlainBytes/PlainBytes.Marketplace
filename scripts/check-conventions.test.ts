import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkBranch, checkLabels, checkMessage, checkSessionLinks, checkSubject, run } from '../plugins/plainbytes-repo/skills/git-conventions/assets/check-conventions.mjs';

const script = new URL('../plugins/plainbytes-repo/skills/git-conventions/assets/check-conventions.mjs', import.meta.url).pathname;

test('good subjects pass', () => {
  for (const s of ['Add IndexOf for spans', 'Fix crash when the config file is empty', 'Return ValueTask from Send',
    'Bump typescript from 6.0.3 to 7.0.2', 'Embed the font', 'Handle rotation on iOS', 'Speed up iPhone builds'])
    assert.deepEqual(checkSubject(s), [], s);
});

test('bad subjects fail', () => {
  for (const s of ['feat(spans): add indexOf', 'fix: crash', 'deps: Bump x', 'Fixed stuff.', 'WIP', 'update', '[WIP] labels',
    'add IndexOf', 'Added IndexOf', 'Add labels \u{1F680}', 'Ship it!', `Add ${'x'.repeat(70)}`])
    assert.ok(checkSubject(s).length > 0, s);
});

test('messages need a blank line after the subject; merges, reverts and fixups pass', () => {
  assert.deepEqual(checkMessage('Add IndexOf for spans\n\nWhy.\n\nFixes #78\n'), []);
  assert.ok(checkMessage('Add IndexOf for spans\nWhy.\n').length > 0);
  assert.deepEqual(checkMessage('# a git comment\nAdd x\n'), []);
  for (const m of ["Merge branch 'main' into feature/x", 'Revert "Add x"', 'fixup! Add x', 'squash! Add x'])
    assert.deepEqual(checkMessage(m), [], m);
});

test('branches', () => {
  for (const b of ['feature/78-span-indexof', 'bug/142-empty-config-crash', 'feature/release-label-sections', 'dependabot/npm_and_yarn/x-1.2', 'main'])
    assert.deepEqual(checkBranch(b), [], b);
  for (const b of ['fix/EmptyConfig', 'arpad/spans-wip', 'feature/', 'feature/Spans', 'feature/78_spans', 'bug/wip',
    `feature/${'a'.repeat(60)}`])
    assert.ok(checkBranch(b).length > 0, b);
});

test('exactly one release label', () => {
  assert.deepEqual(checkLabels(['fix']), []);
  assert.deepEqual(checkLabels(['fix', 'good first issue']), []);
  assert.ok(checkLabels([]).length > 0);
  assert.ok(checkLabels(['fix', 'feature']).length > 0);
});

test('bots are skipped, and env stands in for flags', () => {
  assert.deepEqual(run(['--author', 'dependabot[bot]', '--title', 'deps: bump x', '--labels', '']), []);
  const saved = { ...process.env };
  try {
    Object.assign(process.env, { CONVENTIONS_TITLE: 'fix: x', CONVENTIONS_BRANCH: 'feature/1-x', CONVENTIONS_LABELS: 'fix', CONVENTIONS_AUTHOR: 'someone' });
    const problems = run([]);
    assert.ok(problems.length > 0 && problems.every((p) => p.startsWith('Pull request title')), problems.join('\n'));
  } finally {
    process.env = saved;
  }
});

test('the CLI exits 1 on problems and 0 when clean', () => {
  assert.doesNotThrow(() => execFileSync('node', [script, '--title', 'Add x', '--branch', 'feature/x', '--labels', 'feature'], { stdio: 'pipe' }));
  assert.throws(() => execFileSync('node', [script, '--title', 'feat: add x'], { stdio: 'pipe' }), (e: { status: number }) => e.status === 1);
  const dir = mkdtempSync(join(tmpdir(), 'conventions-'));
  writeFileSync(join(dir, 'MSG'), 'Fixed stuff.\n');
  assert.throws(() => execFileSync('node', [script, '--message', join(dir, 'MSG')], { stdio: 'pipe' }));
});

test('session links are detected in any case and other links pass', () => {
  for (const t of ['https://claude.ai/code/session_01abc', 'See HTTPS://CLAUDE.AI/CODE/SESSION_01ABC', 'Claude-Session: abc', '  claude-session: x', 'Body\nCLAUDE-SESSION: x'])
    assert.ok(checkSessionLinks(t).some((p) => p.includes('session link')), t);
  for (const t of ['', 'https://claude.ai/code', 'https://claude.ai/code/session_', 'https://claude.com/claude-code', 'Co-authored-by: Claude <noreply@anthropic.com>', 'About the Claude-Session: trailer'])
    assert.deepEqual(checkSessionLinks(t), [], t);
});

test('checkMessage reports session links, including in merge, revert and fixup messages', () => {
  const link = '\n\nClaude-Session: https://claude.ai/code/session_01abc\n';
  for (const s of ['Add x', 'Merge branch main', 'Revert "Add x"', 'fixup! Add x'])
    assert.ok(checkMessage(s + link).some((p) => p.includes('session link')), s);
  for (const s of ['Merge branch main\n', 'Revert "Add x"\n', 'fixup! Add x\n'])
    assert.deepEqual(checkMessage(s), [], s);
});

test('checkMessage ignores session links in comments and after the scissors line', () => {
  assert.deepEqual(checkMessage('Add x\n\n# Claude-Session: abc\n# https://claude.ai/code/session_01abc\n'), []);
  const diff = 'Add x\n\n# ------------------------ >8 ------------------------\n# Do not modify or remove the line above.\ndiff --git a/f b/f\n+https://claude.ai/code/session_01abc\n+Claude-Session: x\n';
  assert.deepEqual(checkMessage(diff), []);
});

test('--body and CONVENTIONS_BODY check the description', () => {
  const out = run(['--body', 'https://claude.ai/code/session_01abc']);
  assert.ok(out.length === 1 && out[0].startsWith('Pull request description: ') && out[0].includes('session link'), out.join('\n'));
  assert.deepEqual(run(['--body', '']), []);
  assert.deepEqual(run(['--body', 'See https://claude.com/claude-code']), []);
  assert.deepEqual(run(['--author', 'dependabot[bot]', '--body', 'Claude-Session: x']), []);
  const saved = { ...process.env };
  try {
    process.env.CONVENTIONS_BODY = 'Claude-Session: x';
    assert.ok(run([]).every((p) => p.startsWith('Pull request description')) && run([]).length === 1);
    process.env.CONVENTIONS_AUTHOR = 'x[bot]';
    assert.deepEqual(run([]), []);
  } finally {
    process.env = saved;
  }
});

test('a pull request title with a session link is reported', () => {
  const out = run(['--title', 'Add x https://claude.ai/code/session_01abc']);
  assert.ok(out.some((p) => p.startsWith('Pull request title') && p.includes('session link')), out.join('\n'));
});

test('the CLI rejects a session link in the description', () => {
  assert.throws(() => execFileSync('node', [script, '--body', 'https://claude.ai/code/session_01abc'], { stdio: 'pipe' }), (e: { status: number }) => e.status === 1);
});
