import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { parse } from 'yaml';

const root = new URL('../', import.meta.url).pathname;
const assetDirs = [
  'plugins/plainbytes-repo/skills/ci-workflows/assets',
  'plugins/plainbytes-site/skills/site-onboard/assets',
  '.github/workflows',
];

function walk(dir: string): string[] {
  let out: string[] = [];
  let entries;
  try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return []; }
  for (const e of entries) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out = out.concat(walk(p));
    else if (/\.ya?ml$/.test(e.name)) out.push(p);
  }
  return out;
}
const workflows = assetDirs.flatMap((d) => walk(join(root, d)))
  .filter((f) => { const y = parse(readFileSync(f, 'utf8')); return y && typeof y === 'object' && 'jobs' in y; });

test('there are workflow templates to check', () => {
  assert.ok(workflows.some((f) => f.includes('ci-workflows/assets/dotnet/')), 'dotnet templates missing');
  assert.ok(workflows.some((f) => f.includes('ci-workflows/assets/node/')), 'node templates missing');
  assert.ok(workflows.some((f) => f.includes('ci-workflows/assets/rust/')), 'rust templates missing');
});

for (const file of workflows) {
  const name = relative(root, file);
  const text = readFileSync(file, 'utf8');
  const wf = parse(text);
  test(`${name}: actions pinned to a full SHA with a version comment`, () => {
    for (const m of text.matchAll(/uses:\s*([^\s#]+)(.*)$/gm)) {
      if (m[1].startsWith('./')) continue;
      assert.match(`${m[1]}${m[2]}`, /@[0-9a-f]{40}\s+# v?\d/, `${name}: ${m[0].trim()}`);
    }
  });
  test(`${name}: declares permissions`, () => {
    const jobs = Object.values(wf.jobs) as Record<string, unknown>[];
    assert.ok('permissions' in wf || jobs.every((j) => 'permissions' in j), `${name} has no permissions block`);
  });
}
