import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { appendFile, cp, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const pluginSrc = new URL('../plugins/plainbytes-style/', import.meta.url).pathname;

async function setup(): Promise<{ plugin: string; dest: string; run: (...args: string[]) => { code: number | null; out: string } }> {
  const base = await mkdtemp(join(tmpdir(), 'pb-vendor-'));
  const plugin = join(base, 'cache', 'plainbytes-style');
  await cp(pluginSrc, plugin, { recursive: true });
  const dest = join(base, 'project', 'src', 'styles');
  const script = join(plugin, 'skills/apply-style/scripts/vendor.mjs');
  const run = (...args: string[]) => {
    const r = spawnSync(process.execPath, [script, ...args], { cwd: tmpdir(), encoding: 'utf8', env: { PATH: process.env.PATH } });
    return { code: r.status, out: r.stdout + r.stderr };
  };
  return { plugin, dest, run };
}

test('vendors web files with lock', async () => {
  const { dest, run } = await setup();
  const r = run('--target', 'web', '--dest', dest);
  assert.equal(r.code, 0, r.out);
  assert.match(await readFile(join(dest, 'tokens.css'), 'utf8'), /plainbytes-style v0\.1\.0/);
  assert.ok(existsSync(join(dest, 'components.css')));
  const lock = JSON.parse(await readFile(join(dest, '.plainbytes-style.json'), 'utf8'));
  assert.equal(lock.version, '0.1.0');
  assert.deepEqual(lock.targets, ['web']);
  assert.deepEqual(Object.keys(lock.files).sort(), ['components.css', 'tokens.css']);
  assert.match(lock.files['tokens.css'], /^[0-9a-f]{64}$/);
});

test('check ok after vendor', async () => {
  const { dest, run } = await setup();
  run('--target', 'web', '--dest', dest);
  const r = run('--check', '--dest', dest);
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /^ok tokens\.css$/m);
  assert.match(r.out, /^ok components\.css$/m);
});

test('check reports modified file', async () => {
  const { dest, run } = await setup();
  run('--target', 'web', '--dest', dest);
  await appendFile(join(dest, 'tokens.css'), '\n:root { --ink: red; }\n');
  const r = run('--check', '--dest', dest);
  assert.equal(r.code, 1);
  assert.match(r.out, /^modified tokens\.css$/m);
  assert.match(r.out, /^ok components\.css$/m);
});

test('check reports missing file', async () => {
  const { dest, run } = await setup();
  run('--target', 'web', '--dest', dest);
  const { rm } = await import('node:fs/promises');
  await rm(join(dest, 'components.css'));
  const r = run('--check', '--dest', dest);
  assert.equal(r.code, 1);
  assert.match(r.out, /^missing components\.css$/m);
});

test('check reports outdated after version bump', async () => {
  const { plugin, dest, run } = await setup();
  run('--target', 'web', '--dest', dest);
  const pj = join(plugin, '.claude-plugin/plugin.json');
  await writeFile(pj, (await readFile(pj, 'utf8')).replace('"0.1.0"', '"0.2.0"'));
  const r = run('--check', '--dest', dest);
  assert.equal(r.code, 1);
  assert.match(r.out, /^outdated tokens\.css$/m);
  assert.match(r.out, /0\.1\.0.*0\.2\.0/);
});

test('check without lock fails', async () => {
  const { dest, run } = await setup();
  const r = run('--check', '--dest', dest);
  assert.equal(r.code, 1);
  assert.match(r.out, /no \.plainbytes-style\.json/);
});

test('refuses to overwrite modified without force', async () => {
  const { dest, run } = await setup();
  run('--target', 'web', '--dest', dest);
  await appendFile(join(dest, 'tokens.css'), '/* mine */\n');
  const r = run('--target', 'web', '--dest', dest);
  assert.equal(r.code, 1);
  assert.match(r.out, /tokens\.css/);
  assert.match(await readFile(join(dest, 'tokens.css'), 'utf8'), /mine/);
});

test('refuses to overwrite an unvendored existing file', async () => {
  const { dest, run } = await setup();
  const { mkdir } = await import('node:fs/promises');
  await mkdir(dest, { recursive: true });
  await writeFile(join(dest, 'tokens.css'), ':root { --brand: blue; }\n');
  const r = run('--target', 'web', '--dest', dest);
  assert.equal(r.code, 1);
  assert.match(await readFile(join(dest, 'tokens.css'), 'utf8'), /--brand/);
});

test('--force overwrites', async () => {
  const { dest, run } = await setup();
  run('--target', 'web', '--dest', dest);
  await appendFile(join(dest, 'tokens.css'), '/* mine */\n');
  const r = run('--target', 'web', '--dest', dest, '--force');
  assert.equal(r.code, 0, r.out);
  assert.doesNotMatch(await readFile(join(dest, 'tokens.css'), 'utf8'), /mine/);
});

test('second target in same dest merges lock', async () => {
  const { dest, run } = await setup();
  run('--target', 'web', '--dest', dest);
  const r = run('--target', 'assets', '--dest', dest);
  assert.equal(r.code, 0, r.out);
  const lock = JSON.parse(await readFile(join(dest, '.plainbytes-style.json'), 'utf8'));
  assert.deepEqual(lock.targets, ['assets', 'web']);
  assert.ok(lock.files['tokens.css'] && lock.files['plain-bytes-logo.png'] && lock.files['favicon.png']);
});

test('avalonia target', async () => {
  const { dest, run } = await setup();
  assert.equal(run('--target', 'avalonia', '--dest', dest).code, 0);
  assert.ok(existsSync(join(dest, 'tokens.avalonia.axaml')));
});

test('runs from a copied plugin dir with cwd elsewhere', async () => {
  const { dest, run } = await setup();
  // setup() already runs with cwd = os.tmpdir() and a minimal env (no CLAUDE_PLUGIN_ROOT)
  assert.equal(run('--target', 'blazor', '--dest', dest).code, 0);
});

test('unknown target exits 1 with the valid list', async () => {
  const { dest, run } = await setup();
  const r = run('--target', 'tailwind', '--dest', dest);
  assert.equal(r.code, 1);
  assert.match(r.out, /web, blazor, avalonia, assets/);
});

test('vendoring a new target after a version bump refreshes the earlier targets', async () => {
  const { plugin, dest, run } = await setup();
  run('--target', 'web', '--dest', dest);
  const pj = join(plugin, '.claude-plugin/plugin.json');
  await writeFile(pj, (await readFile(pj, 'utf8')).replace('"0.1.0"', '"0.2.0"'));
  const css = join(plugin, 'style/tokens.css');
  await writeFile(css, (await readFile(css, 'utf8')).replace('v0.1.0', 'v0.2.0'));
  assert.equal(run('--target', 'assets', '--dest', dest).code, 0);
  assert.match(await readFile(join(dest, 'tokens.css'), 'utf8'), /v0\.2\.0/);
  assert.equal(run('--check', '--dest', dest).code, 0);
});

test('check reports outdated when the source changed without a version bump', async () => {
  const { plugin, dest, run } = await setup();
  run('--target', 'web', '--dest', dest);
  await appendFile(join(plugin, 'style/tokens.css'), '/* new token */\n');
  const r = run('--check', '--dest', dest);
  assert.equal(r.code, 1);
  assert.match(r.out, /^outdated tokens\.css$/m);
  assert.match(r.out, /^ok components\.css$/m);
});
