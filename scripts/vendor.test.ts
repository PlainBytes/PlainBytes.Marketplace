import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFile, cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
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

const AXAML = 'tokens.avalonia.axaml';

/** Adds the Avalonia file to a folder and its lock, as earlier plugin versions did. */
async function addAvaloniaCopy(dest: string, version = '0.1.0'): Promise<void> {
  const lockPath = join(dest, '.plainbytes-style.json');
  const content = '<ResourceDictionary />\n';
  await mkdir(dest, { recursive: true });
  await writeFile(join(dest, AXAML), content);
  const lock = existsSync(lockPath) ? JSON.parse(await readFile(lockPath, 'utf8')) : { targets: [], files: {} };
  lock.version = version;
  lock.targets = [...lock.targets, 'avalonia'].sort();
  lock.files[AXAML] = createHash('sha256').update(content).digest('hex');
  await writeFile(lockPath, JSON.stringify(lock));
}

test('avalonia target copies nothing and names the NuGet package', async () => {
  const { dest, run } = await setup();
  for (const args of [['--dest', dest], []]) {
    const r = run('--target', 'avalonia', ...args);
    assert.equal(r.code, 1);
    assert.match(r.out, /dotnet add package PlainBytes\.Ui\.Avalonia/);
  }
  assert.ok(!existsSync(dest));
});

test('check reports an Avalonia copy as outdated whatever the lock version', async () => {
  for (const version of ['0.0.1', '0.1.0', '99.0.0']) {
    const { dest, run } = await setup();
    await addAvaloniaCopy(dest, version);
    const r = run('--check', '--dest', dest);
    assert.equal(r.code, 1);
    assert.match(r.out, /^outdated tokens\.avalonia\.axaml$/m);
    assert.match(r.out, /dotnet add package PlainBytes\.Ui\.Avalonia/);
    assert.match(r.out, /delete tokens\.avalonia\.axaml and \.plainbytes-style\.json/);
  }
});

test('check reports an edited Avalonia copy as modified and names the NuGet package', async () => {
  const { dest, run } = await setup();
  await addAvaloniaCopy(dest);
  await appendFile(join(dest, AXAML), '<!-- mine -->\n');
  const r = run('--check', '--dest', dest);
  assert.equal(r.code, 1);
  assert.match(r.out, /^modified tokens\.avalonia\.axaml$/m);
  assert.match(r.out, /Move your own changes out/);
  assert.match(r.out, /dotnet add package PlainBytes\.Ui\.Avalonia/);
});

test('refreshing web files leaves an Avalonia copy outdated and keeps the lock', async () => {
  const { dest, run } = await setup();
  run('--target', 'web', '--dest', dest);
  await addAvaloniaCopy(dest, '0.0.1');
  assert.equal(run('--target', 'web', '--dest', dest).code, 0);
  const r = run('--check', '--dest', dest);
  assert.equal(r.code, 1);
  assert.match(r.out, /^ok tokens\.css$/m);
  assert.match(r.out, /^outdated tokens\.avalonia\.axaml$/m);
  assert.match(r.out, /delete tokens\.avalonia\.axaml from/);
});

test('check skips a deleted Avalonia copy and the next vendoring drops it from the lock', async () => {
  for (const target of ['web', 'assets']) {
    const { dest, run } = await setup();
    run('--target', 'web', '--dest', dest);
    await addAvaloniaCopy(dest);
    await rm(join(dest, AXAML));
    const r = run('--check', '--dest', dest);
    assert.equal(r.code, 0, r.out);
    assert.doesNotMatch(r.out, /avalonia/i);
    assert.equal(run('--target', target, '--dest', dest).code, 0);
    const lock = JSON.parse(await readFile(join(dest, '.plainbytes-style.json'), 'utf8'));
    assert.ok(!(AXAML in lock.files));
    assert.ok(!lock.targets.includes('avalonia'));
  }
});

test('check says to delete a lock whose only file was the deleted Avalonia copy', async () => {
  const { dest, run } = await setup();
  await addAvaloniaCopy(dest);
  await rm(join(dest, AXAML));
  const r = run('--check', '--dest', dest);
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /Delete \.plainbytes-style\.json/);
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
  assert.match(r.out, /web, blazor, assets/);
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
