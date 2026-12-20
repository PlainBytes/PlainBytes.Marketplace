import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { cp, readFile, readdir, writeFile } from 'node:fs/promises';
import { basename, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { installed, run, setupProject, writeUiPackage } from './fixtures/ui-registry.ts';
import { checkSkill } from './lib/skills.ts';

const skills = fileURLToPath(new URL('../plugins/plainbytes-style/skills', import.meta.url));
const names = ['apply-style', 'style-review'];
const root = fileURLToPath(new URL('../', import.meta.url));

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

test('the repo holds no copy of the style guide', () => {
  assert.ok(!existsSync(join(root, 'plugins/plainbytes-style/style')), 'the style guide lives in PlainBytes.Ui');
});

/** A version tied to a package name: a pin, a number with a dot right after the name, or "0.3 of" before it. */
const UI_VERSION = new RegExp([
  String.raw`@plainbytes/ui@[\^~<>=\s]*v?\d`,
  String.raw`@plainbytes/ui["'\x60]?[\s:("'\x60]*(?:version\s+)?[\^~<>=\s]*v?\d+\.\d`,
  String.raw`\d\.\d[\w.-]* of ["'\x60]?@plainbytes/ui`,
  String.raw`PlainBytes\.Ui\.Avalonia\b[^\n]*(?:--version|\bVersion=)["'\s]*[\^~<>=]*v?\d`,
  String.raw`PlainBytes\.Ui\.Avalonia["'\x60]?[\s:("'\x60@/]*(?:version\s+)?[\^~<>=\s]*v?\d+\.\d`,
  String.raw`\d\.\d[\w.-]* of ["'\x60]?PlainBytes\.Ui\.Avalonia`,
].join('|'), 'i');

test('a version of @plainbytes/ui or PlainBytes.Ui.Avalonia is told apart from other numbers', () => {
  for (const line of [
    'npm install @plainbytes/ui@1', '@plainbytes/ui@^1.2', '"@plainbytes/ui": ">= 0.3"', '"@plainbytes/ui": "0.3.0"',
    '`@plainbytes/ui` 0.3.0', '@plainbytes/ui v0.3.0', '`@plainbytes/ui` (0.3)', 'Use `@plainbytes/ui` version 0.3.', 'Use version 0.3 of `@plainbytes/ui`.',
    'dotnet add package PlainBytes.Ui.Avalonia --version 0.4.0', '<PackageReference Include="PlainBytes.Ui.Avalonia" Version="0.4.0" />',
    'PlainBytes.Ui.Avalonia 0.4.0', '`PlainBytes.Ui.Avalonia` (0.4)', 'Use version 0.4 of `PlainBytes.Ui.Avalonia`.',
  ]) assert.match(line, UI_VERSION);
  for (const line of [
    'npm install @plainbytes/ui@latest', '@plainbytes/ui v<version>', 'The site imports `@plainbytes/ui` (3 stylesheets).',
    '1. Install `@plainbytes/ui`. 2. Import the stylesheets.', 'Installing `@plainbytes/ui` needs Node 24.0.0 or later.',
    'Copies from plainbytes-style 0.1.0 move to `@plainbytes/ui`.',
    'dotnet add package PlainBytes.Ui.Avalonia', 'Avalonia 12.2.1 or later', 'Add `PlainBytes.Ui.Avalonia` to the app, with Avalonia 12.2.1 or later.',
    '<PackageReference Include="PlainBytes.Ui.Avalonia" />',
  ]) assert.doesNotMatch(line, UI_VERSION);
});

test('no shipped skill file, README.md or AGENTS.md names a version of @plainbytes/ui or PlainBytes.Ui.Avalonia', async () => {
  const shipped = (await readdir(join(root, 'plugins'), { recursive: true, withFileTypes: true }))
    .filter((entry) => entry.isFile())
    .map((entry) => relative(root, join(entry.parentPath, entry.name)))
    .filter((file) => /^plugins\/[^/]+\/skills\//.test(file));
  assert.ok(shipped.includes('plugins/plainbytes-style/skills/apply-style/SKILL.md'));
  const found: string[] = [];
  for (const file of [...shipped, 'README.md', 'AGENTS.md']) {
    const lines = (await readFile(join(root, file), 'utf8')).split('\n');
    lines.forEach((line, i) => UI_VERSION.test(line) && found.push(`${file}:${i + 1}: ${line.trim()}`));
  }
  assert.deepEqual(found, []);
});

test('the Avalonia reference installs the package and wires the theme', async () => {
  const text = await readFile(join(skills, 'apply-style/references/avalonia.md'), 'utf8');
  assert.match(text, /dotnet add package PlainBytes\.Ui\.Avalonia(?![\w. -])/);
  assert.ok(text.includes('<pb:PlainBytesTheme />'));
  assert.ok(text.includes('xmlns:pb="using:PlainBytes.Ui"'));
  assert.ok(text.includes('12.2.1 or later'));
  assert.doesNotMatch(text, /--target avalonia/);
  const skill = await readFile(join(skills, 'apply-style/SKILL.md'), 'utf8');
  assert.doesNotMatch(skill, /--target avalonia/);
  assert.ok(skill.includes('references/avalonia.md'));
});

test('both skills carry the same rule for a missing shared component', async () => {
  const [apply, review] = await Promise.all(names.map(async (name) => /^\*\*A control or pattern with no shared component:\*\*.*$/m.exec(await readMarkdown(join(skills, name)))?.[0]));
  assert.ok(apply);
  assert.equal(apply, review);
  assert.ok(apply.includes('gh issue create -R PlainBytes/PlainBytes.Ui'));
  assert.match(apply, /only when the person asks/);
});

test('the Avalonia review reads the package README and asks for the rendered look', async () => {
  const text = await readFile(join(skills, 'style-review/references/avalonia.md'), 'utf8');
  assert.ok(text.includes('PlainBytesTheme'));
  assert.ok(text.includes('plainbytes.ui.avalonia/<version>/README.md'));
  assert.match(text, /rendered look/);
  assert.match(text, /screenshots/);
  assert.match(text, /12\.2\.1/);
  assert.doesNotMatch(text, /--target avalonia/);
  const skill = await readFile(join(skills, 'style-review/SKILL.md'), 'utf8');
  assert.ok(skill.includes('references/avalonia.md'));
});
