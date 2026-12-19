import { test } from 'node:test';
import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { appendFile, cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { installed, run as runCommand, setupProject, writeUiPackage } from './fixtures/ui-registry.ts';

const skill = 'plugins/plainbytes-style/skills/apply-style/scripts';
const scripts = fileURLToPath(new URL(`../${skill}`, import.meta.url));
const LOCK = '.plainbytes-style.json';
const AXAML = 'tokens.avalonia.axaml';

/** `run` uses a copy of only the skill's scripts, so a read from anywhere else in the plugin fails. */
async function setup(t: TestContext) {
  const context = await setupProject(t);
  const { base, env, project } = context;
  const copy = join(base, 'plugin', skill);
  await cp(scripts, copy, { recursive: true });
  const dest = join(project, 'src', 'styles');
  const run = async (...args: string[]) => {
    const { code, out, err } = await runCommand(process.execPath, [join(copy, 'vendor.mjs'), ...args], env, base);
    return { code, out: out + err };
  };
  const vendor = async (target = 'web', ...args: string[]) => {
    const r = await run('--target', target, '--dest', dest, ...args);
    assert.equal(r.code, 0, r.out);
    return r;
  };
  const check = () => run('--check', '--dest', dest);
  const read = (name: string) => readFile(join(dest, name), 'utf8');
  const readLock = async () => JSON.parse(await read(LOCK));
  return { ...context, dest, run, vendor, check, read, readLock };
}

const sha = (content: string) => createHash('sha256').update(content).digest('hex');

/** A folder and lock as plugin versions before the package wrote them. */
async function writeOldCopy(dest: string, version = '0.1.0', targets = ['web']): Promise<void> {
  const content: Record<string, string> = {};
  if (targets.includes('web')) Object.assign(content, { 'components.css': '/* old components */\n', 'tokens.css': '/* old tokens */\n' });
  if (targets.includes('assets')) Object.assign(content, { 'favicon.png': 'old favicon', 'plain-bytes-logo.png': 'old logo' });
  if (targets.includes('avalonia')) content[AXAML] = '<ResourceDictionary />\n';
  await mkdir(dest, { recursive: true });
  for (const [name, text] of Object.entries(content)) await writeFile(join(dest, name), text);
  const files = Object.fromEntries(Object.entries(content).map(([name, text]) => [name, sha(text)]));
  await writeFile(join(dest, LOCK), JSON.stringify({ version, targets, files }));
}

/** Adds the Avalonia file to a folder that has a lock, and keeps the lock's format. */
async function addAvaloniaCopy(dest: string): Promise<void> {
  const content = '<ResourceDictionary />\n';
  const lock = JSON.parse(await readFile(join(dest, LOCK), 'utf8'));
  lock.targets = [...lock.targets, 'avalonia'].sort();
  lock.files[AXAML] = sha(content);
  await writeFile(join(dest, AXAML), content);
  await writeFile(join(dest, LOCK), JSON.stringify(lock));
}

for (const target of ['web', 'blazor']) {
  test(`vendors ${target} files from the latest package with a lock`, async (t) => {
    const { registry, dest, vendor, read, readLock } = await setup(t);
    await registry.publish('0.4.0');
    await vendor(target);
    const tokens = '/* @plainbytes/ui v0.4.0 */\n';
    const components = '/* @plainbytes/ui components v0.4.0 */\n';
    assert.equal(await read('tokens.css'), tokens);
    assert.equal(await read('components.css'), components);
    assert.deepEqual((await readdir(dest)).sort(), [LOCK, 'components.css', 'tokens.css']);
    const lock = await readLock();
    assert.deepEqual(Object.keys(lock), ['package', 'version', 'targets', 'files']);
    assert.deepEqual(lock, {
      package: '@plainbytes/ui',
      version: '0.4.0',
      targets: [target],
      files: { 'components.css': sha(components), 'tokens.css': sha(tokens) },
    });
  });
}

test('vendors the logo files', async (t) => {
  const { registry, dest, vendor, read } = await setup(t);
  await registry.publish('0.4.0');
  await vendor('assets');
  assert.deepEqual((await readdir(dest)).sort(), [LOCK, 'favicon.png', 'plain-bytes-logo.png']);
  assert.equal(await read('favicon.png'), 'favicon v0.4.0');
  assert.equal(await read('plain-bytes-logo.png'), 'logo v0.4.0');
});

test('vendors the version the project installs, also when it is older than the lock', async (t) => {
  const { registry, project, vendor, read, readLock } = await setup(t);
  await registry.publish('0.4.0');
  await vendor();
  await writeUiPackage(installed(project), '0.2.0');
  await vendor();
  assert.match(await read('tokens.css'), /v0\.2\.0/);
  assert.equal((await readLock()).version, '0.2.0');
});

test('stops before writing anything when the package lacks a file', async (t) => {
  const { project, dest, run, vendor, read, readLock } = await setup(t);
  await writeUiPackage(installed(project), '0.2.0');
  await rm(join(installed(project), 'dist/components.css'));
  const fresh = await run('--target', 'web', '--dest', dest);
  assert.equal(fresh.code, 1);
  assert.match(fresh.out, /@plainbytes\/ui 0\.2\.0 has no readable dist\/components\.css, so nothing was copied/);
  assert.ok(!existsSync(dest));

  await writeUiPackage(installed(project), '0.2.0');
  await vendor();
  await writeUiPackage(installed(project), '0.3.0');
  await rm(join(installed(project), 'assets/logos/favicon.png'));
  assert.equal((await run('--target', 'assets', '--dest', dest)).code, 1);
  assert.match(await read('tokens.css'), /v0\.2\.0/);
  assert.equal((await readLock()).version, '0.2.0');
});

test('check ok after vendor', async (t) => {
  const { registry, vendor, check } = await setup(t);
  await registry.publish('0.4.0');
  await vendor();
  const r = await check();
  assert.equal(r.code, 0, r.out);
  assert.equal(r.out, 'ok components.css\nok tokens.css\n');
});

test('check reports modified file', async (t) => {
  const { registry, dest, vendor, check } = await setup(t);
  await registry.publish('0.4.0');
  await vendor();
  await appendFile(join(dest, 'tokens.css'), '\n:root { --ink: red; }\n');
  const r = await check();
  assert.equal(r.code, 1);
  assert.match(r.out, /^modified tokens\.css$/m);
  assert.match(r.out, /^ok components\.css$/m);
});

test('check reports missing file', async (t) => {
  const { registry, dest, vendor, check } = await setup(t);
  await registry.publish('0.4.0');
  await vendor();
  await rm(join(dest, 'components.css'));
  const r = await check();
  assert.equal(r.code, 1);
  assert.match(r.out, /^missing components\.css$/m);
});

test('check reports files older than the latest release, without a download', async (t) => {
  const { registry, project, vendor, check } = await setup(t);
  await registry.publish('0.9.0');
  await vendor();
  await registry.publish('0.10.0');
  const r = await check();
  assert.equal(r.code, 1);
  assert.match(r.out, /^outdated components\.css$/m);
  assert.match(r.out, /^outdated tokens\.css$/m);
  assert.match(r.out, /@plainbytes\/ui 0\.9\.0; the latest @plainbytes\/ui is 0\.10\.0/);
  assert.doesNotMatch(r.out, /The project installs/);
  assert.deepEqual(registry.downloads, ['0.9.0']);

  await writeUiPackage(installed(project), '0.10.0');
  assert.doesNotMatch((await check()).out, /The project installs/);
});

test('check says to update the installed package first, even when the files match it', async (t) => {
  const { registry, project, vendor, check } = await setup(t);
  await writeUiPackage(installed(project), '0.2.0');
  await vendor();
  await registry.publish('0.4.0');
  const r = await check();
  assert.equal(r.code, 1);
  assert.match(r.out, /^outdated tokens\.css$/m);
  assert.match(r.out, /The project installs @plainbytes\/ui 0\.2\.0\. Update it to 0\.4\.0 first/);
});

test('check still reports every file when the package is declared but not installed', async (t) => {
  const { registry, project, dest, vendor, check } = await setup(t);
  await registry.publish('0.2.0');
  await vendor();
  await registry.publish('0.4.0');
  await writeFile(join(project, 'package.json'), '{"dependencies":{"@plainbytes/ui":"^0.2.0"}}');
  await addAvaloniaCopy(dest);
  const r = await check();
  assert.equal(r.code, 1);
  assert.match(r.out, /^outdated tokens\.css$/m);
  assert.match(r.out, /Install the project's dependencies first/);
  assert.match(r.out, /dotnet add package PlainBytes\.Ui\.Avalonia/);
});

test('check accepts files newer than the latest release', async (t) => {
  const { registry, project, vendor, check } = await setup(t);
  await registry.publish('0.4.0');
  await writeUiPackage(installed(project), '0.5.0-beta.1');
  await vendor();
  const r = await check();
  assert.equal(r.code, 0, r.out);
});

test('offline, check still finds changes and says why it could not look for a newer version', async (t) => {
  const { registry, dest, vendor, check } = await setup(t);
  await registry.publish('0.4.0');
  await vendor();
  await registry.close();
  const clean = await check();
  assert.equal(clean.code, 0, clean.out);
  assert.match(clean.out, /^ok tokens\.css$/m);
  assert.match(clean.out, /Could not check for a newer version/);
  assert.match(clean.out, /ECONNREFUSED/);

  await appendFile(join(dest, 'tokens.css'), '/* mine */\n');
  await rm(join(dest, 'components.css'));
  const r = await check();
  assert.equal(r.code, 1);
  assert.match(r.out, /^modified tokens\.css$/m);
  assert.match(r.out, /^missing components\.css$/m);
  assert.match(r.out, /Could not check for a newer version/);
});

test('offline, vendors from the cache but never downgrades', async (t) => {
  const { registry, cache, dest, run, vendor, read, readLock } = await setup(t);
  await registry.publish('0.4.0');
  await vendor();
  await registry.close();
  await vendor('assets');
  assert.equal((await readLock()).version, '0.4.0');

  await rm(join(cache, '0.4.0'), { recursive: true });
  await writeUiPackage(join(cache, '0.3.0'), '0.3.0');
  const r = await run('--target', 'web', '--dest', dest, '--force');
  assert.equal(r.code, 1);
  assert.match(r.out, /0\.4\.0, which is newer than the cached 0\.3\.0/);
  assert.match(await read('tokens.css'), /v0\.4\.0/);
  assert.equal((await readLock()).version, '0.4.0');
});

test('offline, vendors from the cache over an old lock, whose version is not comparable', async (t) => {
  const { registry, cache, dest, vendor, readLock } = await setup(t);
  await registry.close();
  await writeUiPackage(join(cache, '0.3.0'), '0.3.0');
  await writeOldCopy(dest, '99.0.0');
  await vendor();
  assert.equal((await readLock()).version, '0.3.0');
});

test('check without lock fails', async (t) => {
  const { check } = await setup(t);
  const r = await check();
  assert.equal(r.code, 1);
  assert.match(r.out, /no \.plainbytes-style\.json/);
});

test('names the lock when it can not be read', async (t) => {
  const { dest, check } = await setup(t);
  await mkdir(dest, { recursive: true });
  await writeFile(join(dest, LOCK), '<<<<<<< HEAD\n');
  const r = await check();
  assert.equal(r.code, 1);
  assert.ok(r.out.startsWith(`Could not read ${join(dest, LOCK)}:`), r.out);
});

test('an old lock is outdated online and offline, whatever its version', async (t) => {
  const { registry, dest, check } = await setup(t);
  await registry.publish('0.1.0');
  for (const version of ['0.0.1', '0.1.0', '99.0.0']) {
    await writeOldCopy(dest, version);
    const r = await check();
    assert.equal(r.code, 1);
    assert.match(r.out, /^outdated components\.css$/m);
    assert.match(r.out, /^outdated tokens\.css$/m);
    assert.ok(r.out.includes(`plainbytes-style ${version}; the latest @plainbytes/ui is 0.1.0`), r.out);
  }
  assert.deepEqual(registry.downloads, []);
  await registry.close();
  const r = await check();
  assert.equal(r.code, 1);
  assert.match(r.out, /^outdated tokens\.css$/m);
  assert.match(r.out, /Could not check for a newer version/);
  assert.match(r.out, /now come from @plainbytes\/ui/);
});

test('vendoring over an old lock of the same version refreshes every target and upgrades the lock', async (t) => {
  const { registry, dest, vendor, check, read, readLock } = await setup(t);
  await registry.publish('0.1.0');
  await writeOldCopy(dest, '0.1.0', ['assets', 'web']);
  await vendor();
  assert.match(await read('tokens.css'), /@plainbytes\/ui v0\.1\.0/);
  assert.equal(await read('favicon.png'), 'favicon v0.1.0');
  const lock = await readLock();
  assert.deepEqual(Object.keys(lock), ['package', 'version', 'targets', 'files']);
  assert.deepEqual(lock.targets, ['assets', 'web']);
  assert.equal((await check()).code, 0);
});

test('an edited file under an old lock needs --force', async (t) => {
  const { registry, dest, run, vendor, read, readLock } = await setup(t);
  await registry.publish('0.4.0');
  await writeOldCopy(dest, '0.1.0', ['assets', 'web']);
  await appendFile(join(dest, 'tokens.css'), '/* mine */\n');
  const r = await run('--target', 'assets', '--dest', dest);
  assert.equal(r.code, 1);
  assert.match(r.out, /^ {2}tokens\.css$/m);
  assert.match(await read('tokens.css'), /mine/);
  assert.ok(!('package' in await readLock()));
  await vendor('assets', '--force');
  assert.match(await read('tokens.css'), /v0\.4\.0/);
});

test('refuses to overwrite modified without force', async (t) => {
  const { registry, dest, run, vendor, read } = await setup(t);
  await registry.publish('0.4.0');
  await vendor();
  await appendFile(join(dest, 'tokens.css'), '/* mine */\n');
  const r = await run('--target', 'web', '--dest', dest);
  assert.equal(r.code, 1);
  assert.match(r.out, /tokens\.css/);
  assert.match(await read('tokens.css'), /mine/);
  await vendor('web', '--force');
  assert.doesNotMatch(await read('tokens.css'), /mine/);
});

test('refuses to overwrite an unvendored existing file', async (t) => {
  const { registry, dest, run, read } = await setup(t);
  await registry.publish('0.4.0');
  await mkdir(dest, { recursive: true });
  await writeFile(join(dest, 'tokens.css'), ':root { --brand: blue; }\n');
  const r = await run('--target', 'web', '--dest', dest);
  assert.equal(r.code, 1);
  assert.match(await read('tokens.css'), /--brand/);
});

test('second target in same dest merges lock', async (t) => {
  const { registry, vendor, readLock } = await setup(t);
  await registry.publish('0.4.0');
  await vendor();
  const r = await vendor('assets');
  assert.doesNotMatch(r.out, /vendored tokens\.css/);
  const lock = await readLock();
  assert.deepEqual(lock.targets, ['assets', 'web']);
  assert.deepEqual(Object.keys(lock.files), ['components.css', 'favicon.png', 'plain-bytes-logo.png', 'tokens.css']);
});

test('vendoring a new target after a release refreshes the earlier targets', async (t) => {
  const { registry, vendor, check, read } = await setup(t);
  await registry.publish('0.4.0');
  await vendor();
  await registry.publish('0.5.0');
  await vendor('assets');
  assert.match(await read('tokens.css'), /v0\.5\.0/);
  assert.equal((await check()).code, 0);
});

test('avalonia target copies nothing and names the NuGet package', async (t) => {
  const { dest, run } = await setup(t);
  for (const args of [['--dest', dest], []]) {
    const r = await run('--target', 'avalonia', ...args);
    assert.equal(r.code, 1);
    assert.match(r.out, /dotnet add package PlainBytes\.Ui\.Avalonia/);
  }
  assert.ok(!existsSync(dest));
});

test('check reports an Avalonia copy as outdated whatever the lock version, without asking npm', async (t) => {
  const { registry, dest, check } = await setup(t);
  await registry.close();
  for (const version of ['0.0.1', '0.1.0', '99.0.0']) {
    await writeOldCopy(dest, version, ['avalonia']);
    const r = await check();
    assert.equal(r.code, 1);
    assert.match(r.out, /^outdated tokens\.avalonia\.axaml$/m);
    assert.match(r.out, /dotnet add package PlainBytes\.Ui\.Avalonia/);
    assert.match(r.out, /delete tokens\.avalonia\.axaml and \.plainbytes-style\.json/);
    assert.doesNotMatch(r.out, /Could not check/);
  }
});

test('check reports an edited Avalonia copy as modified and names the NuGet package', async (t) => {
  const { registry, dest, vendor, check } = await setup(t);
  await registry.publish('0.4.0');
  const oldLock = () => writeOldCopy(dest, '0.1.0', ['avalonia']);
  const newLock = async () => {
    await rm(dest, { recursive: true });
    await vendor();
    await addAvaloniaCopy(dest);
  };
  for (const write of [oldLock, newLock]) {
    await write();
    await appendFile(join(dest, AXAML), '<!-- mine -->\n');
    const r = await check();
    assert.equal(r.code, 1);
    assert.match(r.out, /^modified tokens\.avalonia\.axaml$/m);
    assert.match(r.out, /Move your own changes out/);
    assert.match(r.out, /dotnet add package PlainBytes\.Ui\.Avalonia/);
  }
});

test('refreshing web files leaves an Avalonia copy outdated and keeps the lock', async (t) => {
  const { registry, dest, vendor, check } = await setup(t);
  await registry.publish('0.4.0');
  await writeOldCopy(dest, '0.1.0', ['avalonia', 'web']);
  await vendor();
  const r = await check();
  assert.equal(r.code, 1);
  assert.match(r.out, /^ok tokens\.css$/m);
  assert.match(r.out, /^outdated tokens\.avalonia\.axaml$/m);
  assert.match(r.out, /delete tokens\.avalonia\.axaml from/);
});

test('check skips a deleted Avalonia copy and the next vendoring drops it from the lock', async (t) => {
  const { registry, dest, vendor, check, readLock } = await setup(t);
  await registry.publish('0.4.0');
  await vendor();
  for (const target of ['web', 'assets']) {
    await addAvaloniaCopy(dest);
    await rm(join(dest, AXAML));
    const r = await check();
    assert.equal(r.code, 0, r.out);
    assert.doesNotMatch(r.out, /avalonia/i);
    await vendor(target);
    const lock = await readLock();
    assert.ok(!(AXAML in lock.files));
    assert.ok(!lock.targets.includes('avalonia'));
  }

  await writeOldCopy(dest, '0.1.0', ['avalonia', 'web']);
  await rm(join(dest, AXAML));
  assert.doesNotMatch((await check()).out, /avalonia/i);
  await vendor();
  assert.deepEqual((await readLock()).targets, ['web']);
});

test('check says to delete a lock whose only file was the deleted Avalonia copy', async (t) => {
  const { dest, check } = await setup(t);
  await writeOldCopy(dest, '0.1.0', ['avalonia']);
  await rm(join(dest, AXAML));
  const r = await check();
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /Delete \.plainbytes-style\.json/);
});

test('unknown target exits 1 with the valid list', async (t) => {
  const { dest, run } = await setup(t);
  const r = await run('--target', 'tailwind', '--dest', dest);
  assert.equal(r.code, 1);
  assert.match(r.out, /web, blazor, assets/);
});
