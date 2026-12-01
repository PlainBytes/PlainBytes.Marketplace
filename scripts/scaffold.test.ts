import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';

// This repo follows its own repo-scaffold skill.
const root = new URL('../', import.meta.url).pathname;
const assets = join(root, 'plugins/plainbytes-repo/skills/repo-scaffold/assets');
const targets: [string, string][] = [
  ['LICENSE', 'LICENSE'],
  ['SECURITY.md', 'SECURITY.md'],
  ['CODE_OF_CONDUCT.md', 'CODE_OF_CONDUCT.md'],
  ['.editorconfig', '.editorconfig'],
  ['dependabot.yml', '.github/dependabot.yml'],
  ['PULL_REQUEST_TEMPLATE.md', '.github/PULL_REQUEST_TEMPLATE.md'],
  ...readdirSync(join(assets, 'ISSUE_TEMPLATE')).map((f): [string, string] => [`ISSUE_TEMPLATE/${f}`, `.github/ISSUE_TEMPLATE/${f}`]),
];

for (const [asset, target] of targets) {
  test(`${target} exists with no placeholders left`, () => {
    assert.ok(existsSync(join(root, target)), `${target} missing`);
    const text = readFileSync(join(root, target), 'utf8');
    assert.doesNotMatch(text, /<repo>|\[INSERT CONTACT METHOD\]/);
    assert.ok(existsSync(join(assets, asset)));
  });
}

test('identical scaffold files match the templates', () => {
  for (const f of ['LICENSE', '.editorconfig', 'PULL_REQUEST_TEMPLATE.md', 'ISSUE_TEMPLATE/bug.yml', 'ISSUE_TEMPLATE/feature.yml'])
    assert.equal(readFileSync(join(root, f.startsWith('LICENSE') || f.startsWith('.editorconfig') ? f : `.github/${f}`), 'utf8'), readFileSync(join(assets, f), 'utf8'), f);
});

test('dependabot keeps only this repo\'s ecosystems', () => {
  const ecosystems = parse(readFileSync(join(root, '.github/dependabot.yml'), 'utf8')).updates.map((u: { 'package-ecosystem': string }) => u['package-ecosystem']);
  assert.deepEqual(ecosystems, ['github-actions', 'npm']);
});

test('code of conduct points to private reporting', () => {
  assert.match(readFileSync(join(root, 'CODE_OF_CONDUCT.md'), 'utf8'), /https:\/\/github\.com\/PlainBytes\/PlainBytes\.Marketplace\/security\/advisories\/new/);
});
