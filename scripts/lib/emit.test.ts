import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadMarketplace } from './sources.ts';
import { emitAll } from './emit.ts';
import { cp, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const fixture = new URL('../fixtures/market/', import.meta.url).pathname;
const { marketplace, plugins } = await loadMarketplace(fixture);
const files = emitAll(marketplace, plugins);
const get = (path: string) => {
  const f = files.find((x) => x.path === path);
  assert.ok(f, `missing ${path}`);
  return f.content;
};

test('claude marketplace lists plugins with relative sources', () => {
  const m = JSON.parse(get('.claude-plugin/marketplace.json'));
  assert.equal(m.name, 'fixture');
  assert.equal(m.owner.name, 'Fixture');
  assert.deepEqual(m.plugins.map((p: { name: string }) => p.name), ['beta', 'alpha']);
  assert.equal(m.plugins[0].source, './plugins/beta');
  assert.equal(m.plugins[0].version, '0.1.0');
  assert.equal(m.plugins[0].repository, 'https://github.com/Fixture/Market');
});

test('every plugin gets every harness file', () => {
  const paths = files.map((f) => f.path).sort();
  assert.deepEqual(paths, [
    '.claude-plugin/marketplace.json',
    'plugins/alpha/.claude-plugin/plugin.json', 'plugins/alpha/index.js', 'plugins/alpha/package.json',
    'plugins/beta/.claude-plugin/plugin.json', 'plugins/beta/index.js', 'plugins/beta/package.json',
  ]);
});

test('versions agree across harnesses', () => {
  assert.equal(JSON.parse(get('plugins/alpha/.claude-plugin/plugin.json')).version, '0.1.0');
  assert.equal(JSON.parse(get('plugins/alpha/package.json')).version, '0.1.0');
});

test('opencode package points at index.js', () => {
  const p = JSON.parse(get('plugins/alpha/package.json'));
  assert.equal(p.name, 'alpha');
  assert.equal(p.main, 'index.js');
  assert.equal(p.type, 'module');
});

test('opencode index registers the skills dir', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'pb-oc-'));
  await cp(join(fixture, 'plugins/alpha'), dir, { recursive: true });
  await writeFile(join(dir, 'index.js'), get('plugins/alpha/index.js'));
  await writeFile(join(dir, 'package.json'), get('plugins/alpha/package.json'));
  const mod = await import(pathToFileURL(join(dir, 'index.js')).href);
  assert.equal(mod.default.id, 'alpha');
  // v1: config hook adds the skills path once
  const hooks = await mod.default.server({});
  const config: { skills?: { paths: string[] } } = {};
  await hooks.config(config);
  await hooks.config(config);
  assert.deepEqual(config.skills?.paths, [join(dir, 'skills')]);
  // v2: setup adds each skill
  const added: Record<string, string>[] = [];
  await mod.default.setup({ skill: { transform: async (fn: (d: unknown) => void) => fn({ add: (s: Record<string, string>) => added.push(s) }) } });
  assert.equal(added.length, 1);
  assert.equal(added[0].id, 'alpha-skill');
  assert.equal(added[0].description, 'Use when testing the alpha fixture.');
  assert.equal(added[0].path, join(dir, 'skills/alpha-skill/SKILL.md'));
  assert.match(added[0].content, /^\n?# Alpha skill/);
});

test('json is stable', () => {
  const again = emitAll(marketplace, plugins);
  assert.deepEqual(again, files);
  for (const f of files.filter((x) => x.path.endsWith('.json'))) assert.ok(f.content.endsWith('}\n'));
});
