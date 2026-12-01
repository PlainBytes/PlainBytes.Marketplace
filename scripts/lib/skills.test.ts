import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { validate } from '../validate.ts';

const fixture = new URL('../fixtures/market/', import.meta.url).pathname;

async function fresh(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'pb-val-'));
  await cp(fixture, dir, { recursive: true });
  return dir;
}
const skill = (name: string, body = '# Title\n\nBody.\n', desc = `Use when testing ${name}.`) =>
  `---\nname: ${name}\ndescription: ${desc}\n---\n\n${body}`;
const alphaSkill = (dir: string) => join(dir, 'plugins/alpha/skills/alpha-skill/SKILL.md');

test('clean fixture passes', async () => {
  assert.deepEqual(await validate(await fresh()), []);
});

test('name must match folder', async () => {
  const dir = await fresh();
  await writeFile(alphaSkill(dir), skill('other-name'));
  const problems = await validate(dir);
  assert.ok(problems.some((p) => p.includes('plugins/alpha/skills/alpha-skill/SKILL.md') && p.includes('other-name')), problems.join('\n'));
});

test('description required', async () => {
  const dir = await fresh();
  await writeFile(alphaSkill(dir), '---\nname: alpha-skill\n---\n\n# T\n');
  assert.ok((await validate(dir)).some((p) => p.includes('description')));
});

test('broken reference link', async () => {
  const dir = await fresh();
  await writeFile(alphaSkill(dir), skill('alpha-skill', 'See [the web guide](references/web.md) and run `scripts/vendor.mjs`.\n'));
  const problems = await validate(dir);
  assert.ok(problems.some((p) => p.includes('references/web.md')), problems.join('\n'));
  assert.ok(problems.some((p) => p.includes('scripts/vendor.mjs')), problems.join('\n'));
});

test('existing reference passes', async () => {
  const dir = await fresh();
  await mkdir(join(dir, 'plugins/alpha/skills/alpha-skill/references'));
  await writeFile(join(dir, 'plugins/alpha/skills/alpha-skill/references/web.md'), '# Web\n\nSee [back](../SKILL.md).\n');
  await writeFile(alphaSkill(dir), skill('alpha-skill', 'See [the web guide](references/web.md).\n'));
  assert.deepEqual(await validate(dir), []);
});

test('unlisted plugin folder', async () => {
  const dir = await fresh();
  await mkdir(join(dir, 'plugins/gamma'));
  assert.ok((await validate(dir)).some((p) => p.includes('plugins/gamma') && p.includes('marketplace.yml')));
});

test('plugin without skills', async () => {
  const dir = await fresh();
  await cp(join(dir, 'plugins/alpha/skills'), join(dir, 'tmp-skills'), { recursive: true });
  const { rm } = await import('node:fs/promises');
  await rm(join(dir, 'plugins/alpha/skills'), { recursive: true });
  assert.ok((await validate(dir)).some((p) => p.includes('plugins/alpha') && p.includes('no skills')));
});

test('duplicate skill names across plugins', async () => {
  const dir = await fresh();
  await mkdir(join(dir, 'plugins/beta/skills/alpha-skill'), { recursive: true });
  await writeFile(join(dir, 'plugins/beta/skills/alpha-skill/SKILL.md'), skill('alpha-skill'));
  assert.ok((await validate(dir)).some((p) => p.includes('alpha-skill') && p.includes('more than one plugin')));
});

test('emoji rejected', async () => {
  const dir = await fresh();
  await writeFile(alphaSkill(dir), skill('alpha-skill', '# Title\n\nShip it \u{1F680}\n'));
  assert.ok((await validate(dir)).some((p) => p.includes('emoji')));
});

test('exclamation outside code fences rejected', async () => {
  const dir = await fresh();
  await writeFile(alphaSkill(dir), skill('alpha-skill', '# Title\n\nDone!\n'));
  assert.ok((await validate(dir)).some((p) => p.includes('exclamation')));
});

test('exclamation inside code fences allowed', async () => {
  const dir = await fresh();
  await writeFile(alphaSkill(dir), skill('alpha-skill', '# Title\n\n```sh\n[ ! -f x ] && echo hi!\n```\n\nUse `!important` never.\n'));
  assert.deepEqual(await validate(dir), []);
});

test('too long skill', async () => {
  const dir = await fresh();
  await writeFile(alphaSkill(dir), skill('alpha-skill', '# T\n' + 'line\n'.repeat(510)));
  assert.ok((await validate(dir)).some((p) => p.includes('500 lines')));
});

test('links inside inline code are examples, not references', async () => {
  const dir = await fresh();
  await writeFile(alphaSkill(dir), skill('alpha-skill', '# T\n\nWrite `[home](../index.md)` to link home.\n'));
  assert.deepEqual(await validate(dir), []);
});

test('skill folder without SKILL.md', async () => {
  const dir = await fresh();
  await mkdir(join(dir, 'plugins/alpha/skills/half-done/assets'), { recursive: true });
  const problems = await validate(dir);
  assert.ok(problems.some((p) => p.includes('plugins/alpha/skills/half-done') && p.includes('SKILL.md')), problems.join('\n'));
});
