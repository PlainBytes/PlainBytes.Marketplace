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

test('node release upgrades npm for trusted publishing before publish', () => {
  const text = readFileSync(join(root, 'plugins/plainbytes-repo/skills/ci-workflows/assets/node/release.yml'), 'utf8');
  const upgrade = text.search(/npm install --global npm@11\.(\d+)\.\d+/);
  assert.ok(upgrade > 0, 'no pinned npm 11 upgrade');
  assert.ok(Number(text.match(/npm@11\.(\d+)/)![1]) >= 5, 'npm must be >= 11.5.1');
  assert.ok(upgrade < text.indexOf('npm publish'));
});

test('no secrets or step outputs expanded inside run scripts', () => {
  for (const file of workflows) {
    const wf = parse(readFileSync(file, 'utf8'));
    for (const job of Object.values(wf.jobs) as { steps?: { run?: string }[] }[])
      for (const step of job.steps ?? [])
        assert.doesNotMatch(step.run ?? '', /\$\{\{\s*(secrets\.|steps\.|github\.event\.)/, `${relative(root, file)}: ${step.run}`);
  }
});

test('marketplace release only tags main and runs the tests first', () => {
  const wf = parse(readFileSync(join(root, '.github/workflows/release.yml'), 'utf8'));
  assert.equal(wf.jobs.release.if, "github.ref == 'refs/heads/main'");
  const runs = wf.jobs.release.steps.map((s: { run?: string }) => s.run ?? '');
  const tests = runs.findIndex((r: string) => r === 'npm test');
  const create = runs.findIndex((r: string) => r.includes('gh release create'));
  assert.ok(tests >= 0 && tests < create, 'npm test must run before creating releases');
  assert.ok(runs.some((r: string) => r.includes('--check-bumps')), 'release must check version bumps');
});

test('ci checks version bumps', () => {
  const text = readFileSync(join(root, '.github/workflows/ci.yml'), 'utf8');
  assert.match(text, /node scripts\/pending-releases\.ts --check-bumps/);
  assert.match(text, /fetch-depth: 0/);
});

const securityTemplate = join(root, 'plugins/plainbytes-repo/skills/ci-workflows/assets/security.yml');

function checkSecurityWorkflow(file: string, languages: string[]) {
  const text = readFileSync(file, 'utf8');
  const wf = parse(text);
  assert.deepEqual(wf.permissions, { contents: 'read' });
  assert.ok(wf.on.pull_request !== undefined && wf.on.push && wf.on.schedule, 'runs on PRs, pushes and a schedule');
  // secrets: gitleaks over the full history, binary verified by checksum
  const secrets = wf.jobs.secrets;
  assert.equal(secrets.steps[0].with['fetch-depth'], 0);
  const runs = secrets.steps.map((s: { run?: string }) => s.run ?? '').join('\n');
  assert.match(runs, /sha256sum --check/);
  assert.match(runs, /gitleaks git .*--exit-code 1/);
  // dependency review only on pull requests
  assert.equal(wf.jobs['dependency-review'].if, "github.event_name == 'pull_request'");
  assert.match(text, /fail-on-severity: high/);
  // CodeQL: the only job allowed to write security events
  assert.deepEqual(wf.jobs.codeql.permissions, { contents: 'read', 'security-events': 'write', actions: 'read' });
  assert.deepEqual(wf.jobs.codeql.strategy.matrix.language, languages);
  for (const [name, job] of Object.entries(wf.jobs) as [string, { permissions?: Record<string, string> }][])
    if (name !== 'codeql') assert.ok(!JSON.stringify(job.permissions ?? {}).includes('write'), `${name} must not write`);
}

test('security template: secrets, dependency review and CodeQL', () => {
  checkSecurityWorkflow(securityTemplate, ['actions']);
});

test('this repo runs the security workflow for its own languages', () => {
  checkSecurityWorkflow(join(root, '.github/workflows/security.yml'), ['actions', 'javascript-typescript']);
});
