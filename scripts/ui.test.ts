import { test } from 'node:test';
import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { chmod, mkdir, readFile, readdir, realpath, rm, stat, symlink, utimes, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { installed, run, setupProject, writeUiPackage } from './fixtures/ui-registry.ts';
import type { Result } from './fixtures/ui-registry.ts';

const script = fileURLToPath(new URL('../plugins/plainbytes-style/skills/apply-style/scripts/ui.mjs', import.meta.url));

async function setup(t: TestContext) {
  const context = await setupProject(t);
  const { base, temp, cache, project, env } = context;
  const ui = (dir = project, extra: Record<string, string> = {}) => run(process.execPath, [script, '--project', dir], { ...env, ...extra }, base);
  const uiLatest = () => run(process.execPath, [script, '--project', project, '--latest'], env, base);
  /** Only finished versions are left in the cache, and none of the script's own temp folders. */
  const assertCached = async (...versions: string[]) => {
    assert.deepEqual(existsSync(cache) ? (await readdir(cache)).sort() : [], versions);
    assert.deepEqual((await readdir(temp)).filter((name) => name.startsWith('plainbytes-style-')), []);
  };
  return { ...context, ui, uiLatest, assertCached };
}

function found(r: Result): { version: string; folder: string; source: string; latest?: string | null } {
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /^\{.*\}\n$/);
  return JSON.parse(r.out);
}

test('uses the installed version even when npm has a newer one', async (t) => {
  const { registry, project, ui, assertCached } = await setup(t);
  await registry.publish('0.4.0');
  await writeUiPackage(installed(project), '0.2.0');
  assert.deepEqual(found(await ui()), { version: '0.2.0', folder: installed(project), source: 'installed' });
  await assertCached();
});

test('looks in the current folder without --project', async (t) => {
  const { project, env } = await setup(t);
  await writeUiPackage(installed(project), '0.2.0');
  assert.equal(found(await run(process.execPath, [script], env, project)).version, '0.2.0');
});

test('finds a copy hoisted to the workspace root, from a folder that does not exist yet', async (t) => {
  const { project, ui } = await setup(t);
  await writeUiPackage(installed(project), '0.3.0');
  await mkdir(join(project, 'packages/web'), { recursive: true });
  await writeFile(join(project, 'packages/web/package.json'), '{"dependencies":{"@plainbytes/ui":"^0.3.0"}}');
  assert.deepEqual(found(await ui(join(project, 'packages/web/src/styles'))), { version: '0.3.0', folder: installed(project), source: 'installed' });
});

test('follows a linked project folder to its real repository', async (t) => {
  const { base, registry, project, ui } = await setup(t);
  await registry.publish('0.4.0');
  await writeUiPackage(installed(project), '0.3.0');
  await mkdir(join(project, 'packages/web'), { recursive: true });
  const link = join(base, 'link');
  await symlink(join(project, 'packages/web'), link, 'junction');
  const expected = { version: '0.3.0', folder: await realpath(installed(project)), source: 'installed' };
  assert.deepEqual(found(await ui(link)), expected);
  assert.deepEqual(found(await ui(join(link, 'src/styles'))), expected);
});

for (const kind of ['folder', 'file']) {
  test(`does not look above a .git ${kind}`, async (t) => {
    const { base, registry, project, ui } = await setup(t);
    await registry.publish('0.4.0');
    await writeUiPackage(installed(base), '0.1.0');
    await writeFile(join(base, 'package.json'), '{"dependencies":{"@plainbytes/ui":"0.1.0"}}');
    if (kind === 'file') {
      await rm(join(project, '.git'), { recursive: true });
      await writeFile(join(project, '.git'), 'gitdir: elsewhere\n');
    }
    assert.equal(found(await ui(join(project, 'src'))).source, 'npm');
  });
}

test('stops when the package is declared but not installed', async (t) => {
  const { registry, project, ui, assertCached } = await setup(t);
  await registry.publish('0.4.0');
  await writeFile(join(project, 'package.json'), '{"devDependencies":{"@plainbytes/ui":"^0.3.0"}}');
  const r = await ui(join(project, 'src'));
  assert.equal(r.code, 1);
  assert.equal(r.out, '');
  assert.match(r.err, /Install the project's dependencies first/);
  assert.match(r.err, /Yarn Plug'n'Play/);
  await assertCached();
});

test('stops when the installed copy has no dist/tokens.css', async (t) => {
  const { registry, project, ui } = await setup(t);
  await registry.publish('0.4.0');
  await writeUiPackage(installed(project), '0.2.0');
  await rm(join(installed(project), 'dist'), { recursive: true });
  const r = await ui();
  assert.equal(r.code, 1);
  assert.match(r.err, /incomplete.*dist\/tokens\.css/);
});

test('downloads the latest once, then uses it again', async (t) => {
  const { registry, cache, ui, assertCached } = await setup(t);
  await registry.publish('0.3.0');
  const expected = { version: '0.3.0', folder: join(cache, '0.3.0'), source: 'npm' };
  assert.deepEqual(found(await ui()), expected);
  assert.match(await readFile(join(cache, '0.3.0/dist/tokens.css'), 'utf8'), /v0\.3\.0/);
  assert.deepEqual(found(await ui()), expected);
  assert.deepEqual(registry.downloads, ['0.3.0']);

  await registry.publish('0.4.0');
  assert.equal(found(await ui()).version, '0.4.0');
  assert.deepEqual(registry.downloads, ['0.3.0', '0.4.0']);
  await assertCached('0.3.0', '0.4.0');
});

test('replaces a damaged cached version', async (t) => {
  const { registry, cache, ui, assertCached } = await setup(t);
  await registry.publish('0.3.0');
  await ui();
  await rm(join(cache, '0.3.0/package.json'));
  assert.equal(found(await ui()).source, 'npm');
  assert.ok(existsSync(join(cache, '0.3.0/package.json')));
  await assertCached('0.3.0');
});

test('offline, uses the newest cached version by semver and names it', async (t) => {
  const { registry, cache, ui, assertCached } = await setup(t);
  const versions = ['0.10.0', '0.10.0-beta.10', '0.10.0-beta.2', '0.9.0'];
  for (const version of versions) await writeUiPackage(join(cache, version), version);
  await mkdir(join(cache, '0.11.0'));
  await registry.close();
  const r = await ui();
  assert.deepEqual(found(r), { version: '0.10.0', folder: join(cache, '0.10.0'), source: 'cache' });
  assert.match(r.err, /cached version 0\.10\.0/);
  assert.match(r.err, /ECONNREFUSED/);

  await rm(join(cache, '0.10.0'), { recursive: true });
  assert.equal(found(await ui()).version, '0.10.0-beta.10');
  await assertCached('0.10.0-beta.10', '0.10.0-beta.2', '0.11.0', '0.9.0');
});

test('offline without a cached version, stops with the reason npm gave, even when the npm cache is warm', async (t) => {
  const { base, registry, cache, env, ui, assertCached } = await setup(t);
  await registry.publish('0.3.0');
  const { npm_config_cache: _, ...defaultCache } = env; // npm then uses ~/.npm
  const views = async () => {
    for (const npmEnv of [env, defaultCache]) {
      const r = await run('npm', ['view', '@plainbytes/ui@latest', 'version', '--fetch-retries=0'], npmEnv, base);
      assert.equal(r.out.trim(), '0.3.0', r.err);
    }
  };
  await views();
  await registry.close();
  await views(); // npm answers from its warm caches
  const r = await ui();
  assert.equal(r.code, 1);
  assert.equal(r.out, '');
  assert.match(r.err, /no version is cached/);
  assert.match(r.err, /ECONNREFUSED/);
  await assertCached();

  await writeUiPackage(join(cache, '0.3.0'), '0.3.0');
  assert.equal(found(await ui()).source, 'cache', 'an old answer from the npm cache is not the latest');
});

test('without npm, uses the cached version or says npm is missing', async (t) => {
  const { base, cache, project, ui } = await setup(t);
  const r = await ui(project, { PATH: join(base, 'empty') });
  assert.equal(r.code, 1);
  assert.match(r.err, /npm was not found/);
  await writeUiPackage(join(cache, '0.3.0'), '0.3.0');
  assert.equal(found(await ui(project, { PATH: join(base, 'empty') })).source, 'cache');
});

test('stops on a wrong checksum, even with a cached version and a quiet npm config', async (t) => {
  const { registry, home, cache, ui, assertCached } = await setup(t);
  await writeFile(join(home, '.npmrc'), 'loglevel=silent\n');
  await writeUiPackage(join(cache, '0.2.0'), '0.2.0');
  await registry.publish('0.3.0', { wrongIntegrity: true });
  const r = await ui();
  assert.equal(r.code, 1);
  assert.equal(r.out, '');
  assert.match(r.err, /EINTEGRITY/);
  await assertCached('0.2.0');
});

test('stops when the download holds another version', async (t) => {
  const { registry, ui, assertCached } = await setup(t);
  await registry.publish('0.2.0', { publishedAs: '0.3.0' });
  const r = await ui();
  assert.equal(r.code, 1);
  assert.match(r.err, /not a complete @plainbytes\/ui 0\.3\.0/);
  await assertCached();
});

test('two runs at once both succeed and keep the first copy', async (t) => {
  const { registry, cache, ui, assertCached } = await setup(t);
  await registry.publish('0.3.0');
  registry.holdDownloads(2);
  const runs = [ui(), ui()];
  await Promise.race(runs);
  const first = await stat(join(cache, '0.3.0'));
  registry.releaseDownloads();
  for (const r of await Promise.all(runs)) {
    assert.deepEqual(found(r), { version: '0.3.0', folder: join(cache, '0.3.0'), source: 'npm' });
  }
  assert.deepEqual(registry.downloads, ['0.3.0', '0.3.0']);
  assert.equal((await stat(join(cache, '0.3.0'))).ino, first.ino, 'the second run should keep the first copy');
  await assertCached('0.3.0');
});

test('deletes work folders left by interrupted runs, but not recent ones', async (t) => {
  const { registry, cache, ui, assertCached } = await setup(t);
  await registry.publish('0.3.0');
  for (const name of ['.plainbytes-style-tmp-old', '.plainbytes-style-tmp-fresh']) await writeUiPackage(join(cache, name, 'package'), '0.3.0');
  const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
  await utimes(join(cache, '.plainbytes-style-tmp-old'), twoHoursAgo, twoHoursAgo);
  assert.equal(found(await ui()).source, 'npm');
  await assertCached('.plainbytes-style-tmp-fresh', '0.3.0');
});

const cannotLock = process.platform === 'win32' || process.getuid?.() === 0;
test('still uses the cached version when a temporary folder can not be deleted', { skip: cannotLock }, async (t) => {
  const { base, temp, cache, project, env, ui } = await setup(t);
  await writeUiPackage(join(cache, '0.3.0'), '0.3.0');
  const bin = join(base, 'bin');
  await mkdir(bin);
  await writeFile(join(bin, 'npm'), '#!/bin/sh\nmkdir -p locked/inner\nchmod 500 locked\necho "npm error offline" >&2\nexit 1\n', { mode: 0o755 });
  const r = await ui(project, { PATH: `${bin}:${env.PATH}` });
  const left = (await readdir(temp)).filter((name) => name.startsWith('plainbytes-style-'));
  for (const name of left) await chmod(join(temp, name, 'locked'), 0o700);
  assert.equal(left.length, 1);
  assert.equal(found(r).source, 'cache');
  assert.match(r.err, /Could not delete the temporary folder/);
  assert.match(r.err, /npm error offline/);
});

test('offline, names the cache folder and the variable when the cache is a file', async (t) => {
  const { registry, cache, ui } = await setup(t);
  await registry.close();
  await writeFile(cache, '');
  const r = await ui();
  assert.equal(r.code, 1);
  assert.equal(r.out, '');
  assert.ok(r.err.includes(`cache folder ${cache}:`), r.err);
  assert.match(r.err, /PLAINBYTES_STYLE_CACHE/);
  assert.match(r.err, /ECONNREFUSED/);
});

test('names the cache folder and the variable when it can not be written', async (t) => {
  const { base, registry, project, ui } = await setup(t);
  await registry.publish('0.3.0');
  const blocked = join(base, 'a-file');
  await writeFile(blocked, '');
  const r = await ui(project, { PLAINBYTES_STYLE_CACHE: join(blocked, 'cache') });
  assert.equal(r.code, 1);
  assert.ok(r.err.includes(join(blocked, 'cache')), r.err);
  assert.match(r.err, /PLAINBYTES_STYLE_CACHE/);
});

test('the default cache folder is in the user cache', { skip: process.platform !== 'linux' }, async (t) => {
  const { base, registry, home, project, ui } = await setup(t);
  await registry.publish('0.3.0');
  const unset = { PLAINBYTES_STYLE_CACHE: '' };
  assert.equal(found(await ui(project, unset)).folder, join(home, '.cache/plainbytes-style/0.3.0'));
  const xdg = join(base, 'xdg');
  assert.equal(found(await ui(project, { ...unset, XDG_CACHE_HOME: xdg })).folder, join(xdg, 'plainbytes-style/0.3.0'));
});

test('--latest names the newest release next to an older or current installed copy, without a download', async (t) => {
  const { registry, project, uiLatest, assertCached } = await setup(t);
  await registry.publish('0.4.0');
  for (const version of ['0.2.0', '0.4.0']) {
    await writeUiPackage(installed(project), version);
    assert.deepEqual(found(await uiLatest()), { version, folder: installed(project), source: 'installed', latest: '0.4.0' });
  }
  assert.deepEqual(registry.downloads, []);
  await assertCached();
});

test('--latest repeats a version from npm without asking again', async (t) => {
  const { registry, cache, ui, uiLatest } = await setup(t);
  await registry.publish('0.3.0');
  await ui();
  const before = registry.lookups;
  assert.deepEqual(found(await uiLatest()), { version: '0.3.0', folder: join(cache, '0.3.0'), source: 'npm', latest: '0.3.0' });
  assert.equal(registry.lookups - before, 1);
});

test('offline, --latest is null next to an installed copy and says why', async (t) => {
  const { registry, project, uiLatest } = await setup(t);
  await registry.close();
  await writeUiPackage(installed(project), '0.2.0');
  const r = await uiLatest();
  assert.deepEqual(found(r), { version: '0.2.0', folder: installed(project), source: 'installed', latest: null });
  assert.match(r.err, /Could not check for a newer version/);
  assert.match(r.err, /ECONNREFUSED/);
});

test('offline, --latest is null next to a cached version and says why once', async (t) => {
  const { registry, cache, uiLatest } = await setup(t);
  await registry.close();
  await writeUiPackage(join(cache, '0.3.0'), '0.3.0');
  const r = await uiLatest();
  assert.deepEqual(found(r), { version: '0.3.0', folder: join(cache, '0.3.0'), source: 'cache', latest: null });
  assert.match(r.err, /cached version 0\.3\.0/);
  assert.equal(r.err.match(/^npm error code ECONNREFUSED$/gm)?.length, 1, r.err);
});

test('rejects unknown arguments', async (t) => {
  const { base, env } = await setup(t);
  const r = await run(process.execPath, [script, '--dest', 'x'], env, base);
  assert.equal(r.code, 1);
  assert.match(r.err, /Unknown argument --dest/);
});
