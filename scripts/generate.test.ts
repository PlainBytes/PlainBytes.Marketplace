import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appendFile, cp, mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { generate } from './generate.ts';

const fixture = new URL('./fixtures/market/', import.meta.url).pathname;

async function fresh(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'pb-gen-'));
  await cp(fixture, dir, { recursive: true });
  return dir;
}

test('writes all outputs', async () => {
  const dir = await fresh();
  const { written } = await generate(dir, { check: false });
  assert.ok(written.includes('.claude-plugin/marketplace.json'));
  assert.ok(written.includes('plugins/alpha/index.js'));
  await stat(join(dir, 'plugins/beta/.claude-plugin/plugin.json'));
});

test('idempotent', async () => {
  const dir = await fresh();
  await generate(dir, { check: false });
  const second = await generate(dir, { check: false });
  assert.deepEqual(second.written, []);
  const check = await generate(dir, { check: true });
  assert.deepEqual(check.stale, []);
});

test('check names stale file', async () => {
  const dir = await fresh();
  await generate(dir, { check: false });
  const target = join(dir, 'plugins/alpha/.claude-plugin/plugin.json');
  await appendFile(target, ' ');
  const before = await readFile(target, 'utf8');
  const { stale, written } = await generate(dir, { check: true });
  assert.deepEqual(stale, ['plugins/alpha/.claude-plugin/plugin.json']);
  assert.deepEqual(written, []);
  assert.equal(await readFile(target, 'utf8'), before);
});

test('check finds missing file', async () => {
  const dir = await fresh();
  await generate(dir, { check: false });
  await rm(join(dir, 'plugins/beta/index.js'));
  assert.deepEqual((await generate(dir, { check: true })).stale, ['plugins/beta/index.js']);
});

async function freshReal(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'pb-gen-real-'));
  const root = new URL('../', import.meta.url).pathname;
  await cp(join(root, 'marketplace.yml'), join(dir, 'marketplace.yml'));
  await cp(join(root, 'plugins'), join(dir, 'plugins'), { recursive: true });
  return dir;
}

test('style-review gets an exact copy of the apply-style scripts, and check names a stale or missing one', async () => {
  const dir = await freshReal();
  const skills = 'plugins/plainbytes-style/skills';
  const copies = ['ui.mjs', 'vendor.mjs'].map((name) => `${skills}/style-review/scripts/${name}`);
  await rm(join(dir, skills, 'style-review/scripts'), { recursive: true, force: true });
  await generate(dir, { check: false });
  for (const copy of copies) {
    assert.deepEqual(await readFile(join(dir, copy)), await readFile(join(dir, copy.replace('style-review', 'apply-style'))), copy);
  }
  assert.deepEqual((await generate(dir, { check: true })).stale, []);

  await appendFile(join(dir, skills, 'apply-style/scripts/ui.mjs'), '// changed\n');
  await rm(join(dir, copies[1]));
  assert.deepEqual((await generate(dir, { check: true })).stale, copies);
});

test('style outputs generated when a style dir exists', async () => {
  const dir = await freshReal();
  const { written } = await generate(dir, { check: false });
  for (const f of ['tokens.css', 'components.css', 'tokens.avalonia.axaml'])
    assert.ok(written.includes(`plugins/plainbytes-style/style/${f}`) || (await stat(join(dir, 'plugins/plainbytes-style/style', f))), f);
  const { version } = JSON.parse(await readFile(join(dir, 'plugins/plainbytes-style/.claude-plugin/plugin.json'), 'utf8'));
  assert.ok((await readFile(join(dir, 'plugins/plainbytes-style/style/tokens.css'), 'utf8')).includes(`plainbytes-style v${version} `));
});
