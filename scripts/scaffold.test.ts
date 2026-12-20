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
  ['release.yml', '.github/release.yml'],
  ['CODEOWNERS', '.github/CODEOWNERS'],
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
  for (const f of ['LICENSE', '.editorconfig', 'PULL_REQUEST_TEMPLATE.md', 'release.yml', 'CODEOWNERS', 'ISSUE_TEMPLATE/bug.yml', 'ISSUE_TEMPLATE/feature.yml'])
    assert.equal(readFileSync(join(root, f.startsWith('LICENSE') || f.startsWith('.editorconfig') ? f : `.github/${f}`), 'utf8'), readFileSync(join(assets, f), 'utf8'), f);
});

test('dependabot keeps only this repo\'s ecosystems', () => {
  const ecosystems = parse(readFileSync(join(root, '.github/dependabot.yml'), 'utf8')).updates.map((u: { 'package-ecosystem': string }) => u['package-ecosystem']);
  assert.deepEqual(ecosystems, ['github-actions', 'npm']);
});

test('code of conduct points to private reporting', () => {
  assert.match(readFileSync(join(root, 'CODE_OF_CONDUCT.md'), 'utf8'), /https:\/\/github\.com\/PlainBytes\/PlainBytes\.Marketplace\/security\/advisories\/new/);
});

test('ruleset asset protects the default branch with pull requests and required checks', () => {
  const r = JSON.parse(readFileSync(join(assets, 'ruleset.json'), 'utf8'));
  assert.equal(r.enforcement, 'active');
  assert.deepEqual(r.conditions.ref_name.include, ['~DEFAULT_BRANCH']);
  assert.deepEqual(r.bypass_actors, []);
  const types = r.rules.map((x: { type: string }) => x.type);
  for (const t of ['deletion', 'non_fast_forward', 'pull_request', 'required_status_checks', 'required_signatures', 'code_scanning', 'require_secret_scanning_alert_resolution'])
    assert.ok(types.includes(t), `missing rule ${t}`);
  assert.deepEqual(r.rules.find((x: { type: string }) => x.type === 'pull_request').parameters.allowed_merge_methods, ['merge', 'squash']);
  const checks = r.rules.find((x: { type: string }) => x.type === 'required_status_checks').parameters.required_status_checks;
  for (const c of checks) assert.equal(c.integration_id, 15368, `${c.context} must come from GitHub Actions`);
});

test('tag rulesets protect release tags, with creation in its own ruleset', () => {
  const tags = JSON.parse(readFileSync(join(assets, 'tag-ruleset.json'), 'utf8'));
  const creation = JSON.parse(readFileSync(join(assets, 'tag-creation-ruleset.json'), 'utf8'));
  for (const r of [tags, creation]) {
    assert.equal(r.target, 'tag');
    assert.equal(r.enforcement, 'active');
    assert.deepEqual(r.conditions.ref_name.include, ['refs/tags/v[0-9]*', 'refs/tags/[0-9]*']);
    // Bypass actors skip every rule in a ruleset, so the shipped files have none. The skill adds the team to creation only.
    assert.deepEqual(r.bypass_actors, []);
  }
  assert.deepEqual(tags.rules.map((x: { type: string }) => x.type).sort(), ['deletion', 'non_fast_forward', 'update']);
  assert.deepEqual(creation.rules.map((x: { type: string }) => x.type), ['creation']);
});

test('publishing environments and tag rulesets use the same tag patterns', () => {
  const md = readFileSync(join(root, 'plugins/plainbytes-repo/skills/ci-workflows/SKILL.md'), 'utf8');
  const envPatterns = [...md.matchAll(/deployment-branch-policies -f name='([^']+)' -f type=tag/g)].map((m) => `refs/tags/${m[1]}`);
  const r = JSON.parse(readFileSync(join(assets, 'tag-ruleset.json'), 'utf8'));
  assert.deepEqual(envPatterns, r.conditions.ref_name.include);
});

test('ruleset required checks name jobs the templates define', () => {
  const r = JSON.parse(readFileSync(join(assets, 'ruleset.json'), 'utf8'));
  const contexts = r.rules.find((x: { type: string }) => x.type === 'required_status_checks').parameters.required_status_checks.map((c: { context: string }) => c.context);
  const wf = join(root, 'plugins/plainbytes-repo/skills/ci-workflows/assets');
  const jobs = new Set<string>();
  for (const f of ['security.yml', 'conventions.yml', ...['dotnet', 'node', 'rust'].map((e) => `${e}/ci.yml`)])
    for (const [id, job] of Object.entries(parse(readFileSync(join(wf, f), 'utf8')).jobs as Record<string, { name?: string }>)) jobs.add(job.name ?? id);
  for (const c of contexts) assert.ok(jobs.has(c), `required check ${c} is not a job in the ci-workflows templates`);
});

test('CI templates report a distinct check per ecosystem', () => {
  const wf = join(root, 'plugins/plainbytes-repo/skills/ci-workflows/assets');
  const names = ['dotnet', 'node', 'rust'].flatMap((e) =>
    Object.entries(parse(readFileSync(join(wf, e, 'ci.yml'), 'utf8')).jobs as Record<string, { name?: string }>).map(([id, job]) => job.name ?? id));
  assert.equal(new Set(names).size, names.length, `duplicate CI check names: ${names.join(', ')}`);
});

test('release notes categories use exactly the release labels', async () => {
  const { RELEASE_LABELS } = await import('../plugins/plainbytes-repo/skills/git-conventions/assets/check-conventions.mjs');
  const cfg = parse(readFileSync(join(assets, 'release.yml'), 'utf8')).changelog;
  const used = [...cfg.exclude.labels, ...cfg.categories.flatMap((c: { labels: string[] }) => c.labels)];
  assert.deepEqual([...used].sort(), [...RELEASE_LABELS].sort());
  const md = readFileSync(join(root, 'plugins/plainbytes-repo/skills/repo-scaffold/references/github-settings.md'), 'utf8');
  const created = [...md.matchAll(/gh label create (\S+)/g)].map((m) => m[1]);
  assert.deepEqual([...created].sort(), [...RELEASE_LABELS].sort());
});

test('dependabot labels its pull requests with a release label and no commit prefix', () => {
  for (const f of [join(assets, 'dependabot.yml'), join(root, '.github/dependabot.yml')]) {
    for (const u of parse(readFileSync(f, 'utf8')).updates) {
      assert.deepEqual(u.labels, ['dependencies'], f);
      assert.equal(u['commit-message'], undefined, f);
    }
  }
});

test('claude settings turn off session links in this repo and in the asset', () => {
  for (const f of [join(root, '.claude/settings.json'), join(assets, 'claude-settings.json')]) {
    assert.equal(JSON.parse(readFileSync(f, 'utf8')).attribution?.sessionUrl, false, f);
  }
});
