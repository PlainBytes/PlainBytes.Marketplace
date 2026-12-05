import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadMarketplace } from './sources.ts';

const fixture = new URL('../fixtures/market/', import.meta.url).pathname;
const repoRoot = new URL('../../', import.meta.url).pathname;

async function copyFixture(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'pb-market-'));
  await cp(fixture, dir, { recursive: true });
  return dir;
}

const plugin = (name: string, extra = '') =>
  `name: ${name}\nversion: 0.1.0\ndisplayName: X\ndescription: X.\nkeywords: []\ncategory: development\n${extra}`;

test('loads plugins in marketplace order', async () => {
  const { marketplace, plugins } = await loadMarketplace(fixture);
  assert.equal(marketplace.name, 'fixture');
  assert.deepEqual(plugins.map((p) => p.name), ['beta', 'alpha']);
});

test('rejects unknown key', async () => {
  const dir = await copyFixture();
  await writeFile(join(dir, 'plugins/alpha/plugin.yml'), plugin('alpha', 'versoin: 1\n'));
  await assert.rejects(loadMarketplace(dir), (e: Error) =>
    e.message.includes('versoin') && e.message.includes('plugins/alpha/plugin.yml'));
});

test('rejects bad semver', async () => {
  const dir = await copyFixture();
  await writeFile(join(dir, 'plugins/alpha/plugin.yml'), plugin('alpha').replace('0.1.0', '1.0'));
  await assert.rejects(loadMarketplace(dir), /version/);
});

test('missing plugin folder', async () => {
  const dir = await copyFixture();
  await rm(join(dir, 'plugins/alpha'), { recursive: true });
  await assert.rejects(loadMarketplace(dir),
    { message: 'marketplace.yml lists alpha but plugins/alpha/plugin.yml is missing' });
});

test('name mismatch', async () => {
  const dir = await copyFixture();
  await writeFile(join(dir, 'plugins/alpha/plugin.yml'), plugin('gamma'));
  await assert.rejects(loadMarketplace(dir),
    { message: 'plugins/alpha/plugin.yml: name gamma does not match folder alpha' });
});

test('real marketplace loads', async () => {
  const { marketplace, plugins } = await loadMarketplace(repoRoot);
  assert.equal(marketplace.name, 'plainbytes');
  assert.deepEqual(plugins.map((p) => p.name),
    ['plainbytes-style', 'plainbytes-site', 'plainbytes-docs', 'plainbytes-repo', 'plainbytes-dev']);
});
