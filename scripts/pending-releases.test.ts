import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pendingReleases, changelogSection } from './pending-releases.ts';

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
  assert.equal(pending.length, 4);
});
