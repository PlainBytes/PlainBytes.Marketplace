import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { cp, readFile, readdir, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { installed, run, setupProject, writeUiPackage } from './fixtures/ui-registry.ts';
import { checkSkill } from './lib/skills.ts';

const skills = fileURLToPath(new URL('../plugins/plainbytes-style/skills', import.meta.url));
const names = ['apply-style', 'style-review'];

// What the skills read from the package. A path that PlainBytes.Ui moves or removes breaks them.
const PACKAGE_PATHS = [
  'assets/logos/favicon.png',
  'assets/logos/plain-bytes-logo.png',
  'assets/marks/system-extensions.png',
  'components/<Name>/README.md',
  'components/<Name>/preview.html',
  'dist/components.css',
  'dist/fonts.css',
  'dist/tokens.css',
  'dist/tokens.json',
  'rules/README.md',
  'rules/apps.md',
];

async function readMarkdown(skill: string): Promise<string> {
  const files = (await readdir(skill, { recursive: true })).filter((name) => name.endsWith('.md'));
  return (await Promise.all(files.map((name) => readFile(join(skill, name), 'utf8')))).join('\n');
}

/** The files of the package that the text names. The bare folders `<ui>/` and `<ui>/components/` are left out. */
function packagePaths(text: string): string[] {
  const paths = [...text.matchAll(/<ui>\/([^`\s]*[^`\s/])(?=[`\s])/g)].map((m) => m[1]);
  return [...new Set(paths)].sort();
}

for (const name of names) {
  test(`${name} works when its folder is installed alone`, async (t) => {
    const { base, registry, project, env } = await setupProject(t);
    await registry.publish('1.2.3');
    await writeFile(join(project, 'package.json'), '{"name":"sample","devDependencies":{"vite":"*"}}');
    await writeFile(join(project, 'index.html'), '<body><button>Save</button></body>');
    const skill = join(base, 'installed', name);
    await cp(join(skills, name), skill, { recursive: true });

    assert.deepEqual((await checkSkill(skill, base)).problems, []);
    const text = await readMarkdown(skill);
    assert.doesNotMatch(text, /\.\.\/style\//);

    const command = /node <this skill folder>\/(scripts\/ui\.mjs[^`\n]*)/.exec(text)?.[1];
    assert.ok(command, 'the skill should say how to run ui.mjs');
    const args = command.split(' ').map((arg) => (arg === '<project>' ? project : arg));
    const r = await run(process.execPath, [join(skill, args[0]), ...args.slice(1)], env, base);
    assert.equal(r.code, 0, r.err);
    const { folder, latest } = JSON.parse(r.out);
    assert.equal(latest, name === 'style-review' ? '1.2.3' : undefined);

    const paths = packagePaths(text);
    assert.ok(paths.includes('rules/README.md') && paths.includes('rules/apps.md'), paths.join(', '));
    for (const path of paths) {
      const file = path.replace('<Name>', 'Button');
      assert.ok(existsSync(join(folder, file)), `${basename(folder)} has no ${file}`);
    }
  });
}

test('the skills name exactly the listed package files', async () => {
  const text = (await Promise.all(names.map((name) => readMarkdown(join(skills, name))))).join('\n');
  assert.deepEqual(packagePaths(text), PACKAGE_PATHS);
});

test('every stylesheet the skills import resolves in an installed package, in load order', async (t) => {
  const { project } = await setupProject(t);
  await writeUiPackage(installed(project), '1.2.3');
  const text = (await Promise.all(names.map((name) => readMarkdown(join(skills, name))))).join('\n');
  const imports = [...new Set([...text.matchAll(/@plainbytes\/ui\/[\w./-]*\w/g)].map((m) => m[0]))];
  assert.deepEqual(imports, ['@plainbytes/ui/fonts.css', '@plainbytes/ui/tokens.css', '@plainbytes/ui/components.css']);
  const { resolve } = createRequire(join(project, 'package.json'));
  for (const name of imports) assert.equal(resolve(name), join(installed(project), 'dist', basename(name)));
});

test('both skills define an installed package the same way', async () => {
  const [apply, review] = await Promise.all(names.map(async (name) => /^A project \*\*installs the package\*\* when .*$/m.exec(await readMarkdown(join(skills, name)))?.[0]));
  assert.ok(apply);
  assert.equal(apply, review);
});

test('the install commands name no version', async () => {
  const text = await readMarkdown(join(skills, 'apply-style'));
  const commands = [...text.matchAll(/(npm install|pnpm add|yarn add) @plainbytes\/ui([^\s`]*)/g)];
  for (const manager of ['npm install', 'pnpm add', 'yarn add']) {
    assert.deepEqual(commands.filter((m) => m[1] === manager).map((m) => m[2]).sort(), ['', '@latest']);
  }
});
