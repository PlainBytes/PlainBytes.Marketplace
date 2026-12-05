import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pendingReleases, changelogSection } from './pending-releases.ts';
import { loadMarketplace } from './lib/sources.ts';

const fixture = new URL('./fixtures/market/', import.meta.url).pathname;
async function fresh(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'pb-rel-'));
  await cp(fixture, dir, { recursive: true });
  for (const p of ['alpha', 'beta'])
    await writeFile(join(dir, `plugins/${p}/CHANGELOG.md`), `# Changelog\n\n## 0.1.0\n\n- First ${p} release.\n\n## 0.0.1\n\n- Old.\n`);
  return dir;
}

test('changelog section is the text under the version heading', () => {
  assert.equal(changelogSection('# C\n\n## 1.1.0\n\n- New.\n\n## 1.0.0\n\n- Old.\n', '1.1.0'), '- New.');
  assert.equal(changelogSection('# C\n\n## 1.0.0\n\n- Old.\n', '2.0.0'), null);
});

test('plugins without a tag are pending, in marketplace order', async () => {
  const dir = await fresh();
  const pending = await pendingReleases(dir, new Set(['alpha@0.1.0']));
  assert.deepEqual(pending, [{ plugin: 'beta', version: '0.1.0', tag: 'beta@0.1.0', notes: '- First beta release.' }]);
});

test('nothing pending when all tagged', async () => {
  const dir = await fresh();
  assert.deepEqual(await pendingReleases(dir, new Set(['alpha@0.1.0', 'beta@0.1.0'])), []);
});

test('missing changelog entry fails with the plugin and version', async () => {
  const dir = await fresh();
  await writeFile(join(dir, 'plugins/alpha/CHANGELOG.md'), '# Changelog\n');
  await assert.rejects(pendingReleases(dir, new Set()), /plugins\/alpha\/CHANGELOG\.md has no "## 0\.1\.0" section/);
});

test('real plugins all have a changelog entry for their version', async () => {
  const root = new URL('../', import.meta.url).pathname;
  const pending = await pendingReleases(root, new Set());
  const { plugins } = await loadMarketplace(root);
  assert.equal(pending.length, plugins.length);
});

import { execFileSync } from 'node:child_process';
import { unbumpedPlugins } from './pending-releases.ts';

async function gitFixture(): Promise<{ dir: string; git: (...a: string[]) => string }> {
  const dir = await fresh();
  const git = (...a: string[]) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: dir, encoding: 'utf8' });
  git('init', '-q', '-b', 'main'); git('add', '-A'); git('commit', '-qm', 'init');
  git('tag', 'alpha@0.1.0'); git('tag', 'beta@0.1.0');
  return { dir, git };
}

test('changed plugin without a version bump is reported', async () => {
  const { dir, git } = await gitFixture();
  await writeFile(join(dir, 'plugins/alpha/skills/alpha-skill/SKILL.md'), '---\nname: alpha-skill\ndescription: Changed.\n---\n');
  git('commit', '-qam', 'change');
  assert.deepEqual(await unbumpedPlugins(dir), ['alpha']);
});

test('untagged version or unchanged plugin is fine', async () => {
  const { dir, git } = await gitFixture();
  await writeFile(join(dir, 'plugins/beta/plugin.yml'), (await import('node:fs')).readFileSync(join(dir, 'plugins/beta/plugin.yml'), 'utf8').replace('0.1.0', '0.2.0'));
  await writeFile(join(dir, 'plugins/beta/CHANGELOG.md'), '# Changelog\n\n## 0.2.0\n\n- New.\n');
  await writeFile(join(dir, 'plugins/beta/skills/beta-skill/SKILL.md'), '---\nname: beta-skill\ndescription: Changed.\n---\n');
  git('commit', '-qam', 'bump beta');
  assert.deepEqual(await unbumpedPlugins(dir), []);
});
