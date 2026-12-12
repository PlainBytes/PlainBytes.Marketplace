import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkState, cycles, globsOverlap, list, overview, parseState, readyItems, render, tree } from '../plugins/plainbytes-dev/skills/symphony/scripts/state.mjs';

const skillDir = fileURLToPath(new URL('../plugins/plainbytes-dev/skills/symphony/', import.meta.url));
const temps: string[] = [];
after(() => { for (const d of temps) rmSync(d, { recursive: true, force: true }); });
const script = join(skillDir, 'scripts/state.mjs');

type Step = string;
type Item = { n: number; title: string; status: string; issue?: string; needs?: string; branch?: string; claim?: string; risk?: string; approval?: string; steps?: Step[] };

function stateFile(items: Item[], opts: { waiting?: string; slots?: number } = {}): string {
  const body = items.map((it) => [
    `### ${it.n}. ${it.title}`,
    '',
    `- Status: ${it.status}`,
    `- Issue: ${it.issue ?? 'none'}`,
    `- Needs: ${it.needs ?? 'none'}`,
    `- Branch: ${it.branch ?? ''}`,
    `- Claim: ${it.claim ?? ''}`,
    `- Risk: ${it.risk ?? ''}`,
    '- Merged:',
    ...(it.approval === undefined ? [] : [`- Plan approval: ${it.approval}`]),
    '- Delivers: something',
    '- Acceptance: it works',
    '',
    // A step is its status, optionally with its commit after a space and an at sign: 'doing @1a2b3c4'.
    ...(it.steps ?? []).flatMap((s, i) => {
      const [status, commit = ''] = s.split(' @');
      return [`#### ${i + 1}. Step ${i + 1}`, '', `- Status: ${status}`, `- Commit: ${commit}`, ''];
    }),
  ].join('\n')).join('\n');
  return `# Epic\n\nIntegration branch: feature/x\nParent issue: none\nPull request: none\n\n## Settings\n\n- Parallel work items: ${opts.slots ?? 2}\n\n## Goal\n\nX.\n\n## Decisions waiting\n\n${opts.waiting ?? ''}\n\n## Overview\n\n<!-- overview:start -->\n<!-- overview:end -->\n\n## Work items\n\n${body}`;
}

const workspaces: Item[] = [
  { n: 1, title: 'Workspace model', status: 'done', issue: '#121', steps: ['done', 'done', 'done'] },
  { n: 2, title: 'Invite members', status: 'done', issue: '#122', needs: '#121', steps: ['done', 'done', 'done'] },
  { n: 3, title: 'Workspace switcher', status: 'done', issue: '#123', needs: '#121', steps: ['done', 'done'] },
  { n: 4, title: 'Roles and permissions', status: 'in progress', issue: '#124', needs: '#122', claim: 'src/roles/**', steps: ['doing', 'todo', 'todo'] },
  { n: 5, title: 'Billing per workspace', status: 'in progress', issue: '#125', needs: '#121', claim: 'src/billing/**', steps: ['done', 'review 1/3', 'todo', 'todo'] },
  { n: 6, title: 'Audit log', status: 'upcoming', issue: '#126', needs: '#124, #125' },
];

const tmpFile = (text: string) => {
  const dir = mkdtempSync(join(tmpdir(), 'pb-symphony-'));
  temps.push(dir);
  const file = join(dir, 'epic.md');
  writeFileSync(file, text);
  return file;
};
const run = (...args: string[]) => spawnSync('node', [script, ...args], { encoding: 'utf8' });

test('parseState reads header, settings, work items, needs and steps', () => {
  const s = parseState(stateFile(workspaces));
  assert.equal(s.title, 'Epic');
  assert.equal(s.header.get('Integration branch'), 'feature/x');
  assert.equal(s.settings.get('Parallel work items'), '2');
  assert.equal(s.items.length, 6);
  assert.deepEqual(s.items[5].needs, [4, 5]);
  assert.deepEqual(s.items[4].steps.map((st: { status: string }) => st.status), ['done', 'review 1/3', 'todo', 'todo']);
  assert.deepEqual(s.items[3].claim, ['src/roles/**']);
  assert.equal(parseState(stateFile([{ n: 1, title: 'A', status: 'done' }, { n: 2, title: 'B', status: 'upcoming', needs: '1' }])).items[1].needs[0], 1);
});

test('the tree follows the dependency paths, with step boxes and a needs note', () => {
  assert.deepEqual(tree(parseState(stateFile(workspaces)).items), [
    '#121 Workspace model ................. done          ■■■',
    '├── #122 Invite members .............. done          ■■■',
    '│   └── #124 Roles and permissions ... in progress   □□□',
    '│       └── #126 Audit log ........... upcoming        needs #124, #125',
    '├── #123 Workspace switcher .......... done          ■■',
    '└── #125 Billing per workspace ....... in progress   ■□□□',
    '    └── #126 Audit log (above)',
  ]);
});

test('the overview has progress bars, the tree and a Mermaid graph', () => {
  const o = overview(parseState(stateFile(workspaces)));
  assert.match(o, /^```text\nWork items  ████████░░░░░░░░  3\/6 done · 2 in progress · 0 planned · 1 upcoming · 0 blocked\n/);
  assert.match(o, /\nSteps       ██████████░░░░░░  9\/15 committed · 1 doing · 1 in review · 0 blocked · 4 todo\n/);
  assert.match(o, /```mermaid\nflowchart LR\n/);
  assert.match(o, /  w4\["#124 Roles and permissions"\]:::progress/);
  assert.match(o, /  w5 --> w6/);
  assert.match(o, /classDef blocked/);
});

test('items without an issue use their item number, and blocked items wait on the person', () => {
  const s = parseState(stateFile([
    { n: 1, title: 'Base', status: 'done' },
    { n: 2, title: 'Left', status: 'blocked', needs: '1' },
    { n: 3, title: 'Right', status: 'planned', needs: '1', steps: ['todo'] },
    { n: 4, title: 'Join', status: 'upcoming', needs: '3, 2' },
  ], { waiting: '- Item 2: Which way?' }));
  assert.deepEqual(tree(s.items), [
    '1. Base ........... done',
    '├── 2. Left ....... blocked         waiting on you, see Decisions waiting',
    '│   └── 4. Join (below)',
    '└── 3. Right ...... planned       □',
    '    └── 4. Join ... upcoming        needs item 3, item 2',
  ]);
  assert.match(overview(s), /w4\["4\. Join"\]:::upcoming/);
});

test('render rewrites only the overview and is stable', () => {
  const text = stateFile(workspaces);
  const once = render(text);
  assert.equal(render(once), once);
  const outside = (t: string) => t.replace(/<!-- overview:start -->[\s\S]*<!-- overview:end -->/, '');
  assert.equal(outside(once), outside(text));
  assert.throws(() => render('# X\n'), /markers/);
});

test('check finds unknown needs, cycles, overlapping claims, bad statuses and unexplained blocks', () => {
  const problems = checkState(parseState(stateFile([
    { n: 1, title: 'A', status: 'in progress', claim: 'src/a/**, src/shared.ts' },
    { n: 2, title: 'B', status: 'in progress', claim: 'src/*.ts' },
    { n: 3, title: 'C', status: 'started', needs: '#999', steps: ['review 4/3'] },
    { n: 4, title: 'D', status: 'blocked', needs: '5', risk: 'medium' },
    { n: 5, title: 'E', status: 'upcoming', needs: '4' },
  ])));
  assert.ok(problems.some((p) => /item 3 .* needs #999, which is not a work item/.test(p)), problems.join('\n'));
  assert.ok(problems.some((p) => /dependency cycle: item 4 -> item 5 -> item 4/.test(p)));
  assert.ok(problems.some((p) => /items 1 and 2 both hold their claims, which overlap in src\/shared\.ts and src\/\*\.ts/.test(p)));
  assert.ok(problems.some((p) => /item 3 .* status "started"/.test(p)));
  assert.ok(problems.some((p) => /step 1 has status "review 4\/3"/.test(p)));
  assert.ok(problems.some((p) => /item 4 .* risk "medium"/.test(p)));
  assert.ok(problems.some((p) => /item 4 .* blocked but has no "- Item 4:" entry/.test(p)));
  assert.deepEqual(checkState(parseState(stateFile(workspaces))), []);
});

test('cycles reports each cycle once', () => {
  const s = parseState(stateFile([
    { n: 1, title: 'A', status: 'upcoming', needs: '3' },
    { n: 2, title: 'B', status: 'upcoming', needs: '1' },
    { n: 3, title: 'C', status: 'upcoming', needs: '2' },
  ]));
  assert.deepEqual(cycles(s.items), [[1, 3, 2, 1]]);
  assert.deepEqual(tree(s.items).map((l: string) => l.replace(/ \.+ .*/, '')), ['1. A', '└── 2. B', '    └── 3. C', '        └── 1. A (above)']);
});

test('globsOverlap treats plain paths as folders and errs towards overlap', () => {
  assert.ok(globsOverlap('src/a/**', 'src/a/b.ts'));
  assert.ok(globsOverlap('src', 'src/a/b.ts'));
  assert.ok(globsOverlap('src/**/*.ts', 'src/a/b.ts'));
  assert.ok(globsOverlap('src/*.ts', 'src/x*.ts'));
  assert.ok(globsOverlap('src/{a,b}/x', 'src/c/x'));
  assert.ok(!globsOverlap('src/a/**', 'src/b/**'));
  assert.ok(!globsOverlap('src/*.ts', 'src/a/b.ts'));
  assert.ok(!globsOverlap('src/*.ts', 'src/a.css'));
  assert.ok(!globsOverlap('docs/', 'src/docs/'));
});

test('ready lists one item to plan and the items to start within the free build slots and claims', () => {
  const s = parseState(stateFile([
    { n: 1, title: 'A', status: 'done' },
    { n: 2, title: 'B', status: 'in progress', claim: 'src/b/**', steps: ['doing'] },
    { n: 3, title: 'C', status: 'planned', needs: '1', claim: 'src/b/x.ts', steps: ['todo'] },
    { n: 4, title: 'D', status: 'planned', needs: '1', claim: 'src/d/**', steps: ['todo'] },
    { n: 5, title: 'E', status: 'planned', needs: '1', claim: 'src/e/**', steps: ['todo'] },
    { n: 6, title: 'F', status: 'upcoming', needs: '1' },
    { n: 7, title: 'G', status: 'upcoming', needs: '2' },
    { n: 8, title: 'H', status: 'upcoming', needs: '1' },
    { n: 9, title: 'I', status: 'planned', needs: '1, #999', claim: 'src/i/**', steps: ['todo'] },
  ], { slots: 4 }));
  const r = readyItems(s);
  assert.deepEqual(r.plan.map((it: { num: number }) => it.num), [6]);
  assert.deepEqual(r.start.map((it: { num: number }) => it.num), [4, 5]);
  assert.equal(r.free, 3);
});

test('an item being planned uses no build slot and holds back further planning', () => {
  const s = parseState(stateFile([
    { n: 1, title: 'A', status: 'done' },
    { n: 2, title: 'B', status: 'in progress', needs: '1' },
    { n: 3, title: 'C', status: 'upcoming', needs: '1' },
    { n: 4, title: 'D', status: 'planned', needs: '1', claim: 'src/d/**', steps: ['todo'] },
  ], { slots: 1 }));
  const r = readyItems(s);
  assert.deepEqual(r.plan, []);
  assert.deepEqual(r.planning.map((it: { num: number }) => it.num), [2]);
  assert.deepEqual(r.start.map((it: { num: number }) => it.num), [4]);
  assert.match(tree(s.items).join('\n'), /2\. B \.+ in progress \(planning\)/);
});

test('a blocked item with a branch keeps its build slot and its claim', () => {
  const items: Item[] = [
    { n: 1, title: 'A', status: 'blocked', branch: 'feature/1-a', claim: 'src/a/**', steps: ['blocked'] },
    { n: 2, title: 'B', status: 'planned', claim: 'src/a/x.ts', steps: ['todo'] },
    { n: 3, title: 'C', status: 'planned', claim: 'src/c/**', steps: ['todo'] },
  ];
  const held = readyItems(parseState(stateFile(items, { slots: 2 })));
  assert.equal(held.free, 1);
  assert.deepEqual(held.start.map((it: { num: number }) => it.num), [3]);
  assert.equal(readyItems(parseState(stateFile(items, { slots: 1 }))).start.length, 0);
  const free = readyItems(parseState(stateFile([{ ...items[0], branch: '' }, ...items.slice(1)], { slots: 2 })));
  assert.deepEqual(free.start.map((it: { num: number }) => it.num), [2, 3]);
  const overlap = checkState(parseState(stateFile([items[0], { ...items[1], status: 'in progress' }], { waiting: '- Item 1: Which?' })));
  assert.ok(overlap.some((p) => /items 1 and 2 both hold their claims/.test(p)), overlap.join('\n'));
});

test('claims split on commas outside braces', () => {
  assert.deepEqual(list('src/{a,b}/x.ts, docs/**'), ['src/{a,b}/x.ts', 'docs/**']);
  assert.deepEqual(list('none'), []);
  const s = parseState(stateFile([{ n: 1, title: 'A', status: 'planned', claim: 'src/{a,b}/x.ts, lib/**', steps: ['todo'] }]));
  assert.deepEqual(s.items[0].claim, ['src/{a,b}/x.ts', 'lib/**']);
});

test('check reports missing claims and stray decisions waiting', () => {
  const problems = checkState(parseState(stateFile([
    { n: 1, title: 'A', status: 'planned', steps: ['todo'] },
    { n: 2, title: 'B', status: 'in progress', steps: ['doing'], claim: 'src/b/**' },
    { n: 3, title: 'C', status: 'in progress' },
  ], { waiting: '- Item 2: Which?\n- Item 9: What?' })));
  assert.deepEqual(problems, [
    'item 1 (A) is planned with steps but has no Claim',
    'Decisions waiting has an entry for item 2, which is in progress, not blocked',
    'Decisions waiting has an entry for item 9, which is not a work item',
  ]);
});

test('markers count only as whole lines, and a broken overview hides no sections', () => {
  const text = stateFile(workspaces).replace('## Goal', '## Goal\n\nThe script writes between `<!-- overview:start -->` and `<!-- overview:end -->`.');
  const once = render(text);
  assert.equal(render(once), once);
  assert.ok(once.includes('between `<!-- overview:start -->` and `<!-- overview:end -->`.'));
  assert.throws(() => render('# X\n\nSee <!-- overview:start --> and <!-- overview:end --> here.\n'), /markers/);
  assert.equal(parseState('# X\n\nSee <!-- overview:start --> <!-- overview:end -->\n').hasOverview, false);
  const broken = text.replace('<!-- overview:start -->\n', '<!-- overview:start -->\n```text\n## Work items\n### 99. Ghost\n');
  assert.deepEqual(parseState(broken).items.map((it: { num: number }) => it.num), [1, 2, 3, 4, 5, 6]);
});

test('check reports a planned item without steps and more than one item being planned', () => {
  const problems = checkState(parseState(stateFile([
    { n: 1, title: 'A', status: 'planned', claim: 'src/a/**' },
    { n: 2, title: 'B', status: 'in progress' },
    { n: 3, title: 'C', status: 'in progress' },
  ])));
  assert.deepEqual(problems, [
    'item 1 (A) is planned but has no steps',
    'items 2, 3 are all being planned (in progress with no steps); plan one at a time',
  ]);
});

test('the status column fits the longest status, so notes line up', () => {
  const lines = tree(parseState(stateFile([
    { n: 1, title: 'A', status: 'done' },
    { n: 2, title: 'B', status: 'in progress', needs: '1' },
    { n: 3, title: 'C', status: 'upcoming', needs: '1, 2' },
  ])).items);
  assert.deepEqual(lines, [
    '1. A ....... done',
    '├── 2. B ... in progress (planning)',
    '│   └── 3. C (below)',
    '└── 3. C ... upcoming                 needs item 1, item 2',
  ]);
});

test('CRLF files parse and render with LF line endings', () => {
  const crlf = stateFile(workspaces).replace(/\n/g, '\r\n');
  const s = parseState(crlf);
  assert.equal(s.items.length, 6);
  assert.equal(s.items[0].status, 'done');
  assert.ok(s.hasOverview);
  const out = render(crlf);
  assert.ok(!out.includes('\r'));
  assert.equal(out, render(stateFile(workspaces)));
});

test('fenced code in a work item is not read as steps or fields', () => {
  const text = stateFile([{ n: 1, title: 'A', status: 'planned', claim: 'src/**', steps: ['todo'] }])
    .replace('- Acceptance: it works', '- Acceptance: it works\n\n```markdown\n#### 9. Fake\n\n- Status: nonsense\n```');
  const s = parseState(text);
  assert.equal(s.items[0].steps.length, 1);
  assert.deepEqual(checkState(s), []);
});

test('the CLI checks, lists and renders a state file', () => {
  const good = tmpFile(stateFile(workspaces));
  assert.equal(run('check', good).status, 0);
  assert.match(run('ready', good).stdout, /Plan next:\n- none\nStart now \(0 of 2 slots free\):\n- none/);
  assert.match(run('render', good).stdout, /updated/);
  const rendered = readFileSync(good, 'utf8');
  assert.match(run('render', good).stdout, /unchanged/);
  assert.equal(readFileSync(good, 'utf8'), rendered);
  const bad = run('check', tmpFile(stateFile([{ n: 1, title: 'A', status: 'blocked' }])));
  assert.equal(bad.status, 1);
  assert.match(bad.stdout, /Decisions waiting/);
  assert.equal(run('nope').status, 2);
});

test('the example in state-file.md passes check and is already rendered', () => {
  const doc = readFileSync(join(skillDir, 'references/state-file.md'), 'utf8');
  const example = doc.match(/^~~~markdown\n([\s\S]*?)^~~~$/m)?.[1];
  assert.ok(example);
  assert.deepEqual(checkState(parseState(example)), []);
  assert.equal(render(example), example);
  assert.match(execFileSync('node', [script, 'ready', tmpFile(example)], { encoding: 'utf8' }), /Start now/);
});

test('a plan awaiting approval does not start, holds no slot, and shows in the tree', () => {
  const items: Item[] = [
    { n: 1, title: 'A', status: 'done' },
    { n: 2, title: 'B', status: 'planned', needs: '1', claim: 'src/b/**', approval: 'waiting', steps: ['todo'] },
    { n: 3, title: 'C', status: 'planned', needs: '1', claim: 'src/c/**', steps: ['todo'] },
  ];
  const s = parseState(stateFile(items, { slots: 1 }));
  const r = readyItems(s);
  assert.deepEqual(r.start.map((it: { num: number }) => it.num), [3]);
  assert.deepEqual(r.awaiting.map((it: { num: number }) => it.num), [2]);
  assert.equal(r.free, 1);
  assert.deepEqual(checkState(s), []);
  assert.match(tree(s.items).join('\n'), /2\. B \.+ planned \(awaiting approval\) □/);
  assert.match(run('ready', tmpFile(stateFile(items, { slots: 1 }))).stdout, /Start now \(1 of 1 slots free\):\n- 3\. C\nPlan awaiting approval:\n- 2\. B/);
  const approved = parseState(stateFile([items[0], { ...items[1], approval: '' }, items[2]], { slots: 1 }));
  assert.deepEqual(readyItems(approved).start.map((it: { num: number }) => it.num), [2]);
  assert.match(tree(approved.items).join('\n'), /2\. B \.+ planned +□/);
});

test('check accepts Plan approval only as waiting, and only on planned items', () => {
  const problems = checkState(parseState(stateFile([
    { n: 1, title: 'A', status: 'in progress', claim: 'src/a/**', approval: 'waiting', steps: ['doing'] },
    { n: 2, title: 'B', status: 'planned', claim: 'src/b/**', approval: 'yes', steps: ['todo'] },
    { n: 3, title: 'C', status: 'upcoming', approval: 'waiting' },
  ])));
  assert.deepEqual(problems, [
    'item 1 (A) has Plan approval waiting but is in progress; only a planned item waits for approval',
    'item 2 (B) has Plan approval "yes"; use waiting, or leave it empty once approved',
    'item 3 (C) has Plan approval waiting but is upcoming; only a planned item waits for approval',
  ]);
});

test('a step with a commit counts as committed before it is done, unless it is in review', () => {
  const s = parseState(stateFile([
    { n: 1, title: 'A', status: 'in progress', claim: 'src/a/**', steps: ['doing @1a2b3c4', 'review 1/3 @5d6e7f8', 'doing', 'todo'] },
  ]));
  assert.match(overview(s), /\nSteps       ████░░░░░░░░░░░░  1\/4 committed · 1 doing · 1 in review · 0 blocked · 1 todo\n/);
  assert.match(tree(s.items)[0], /in progress +■■□□$/);
});

test('parseState reads header fields outside code blocks, and the first value wins', () => {
  const text = '# Epic\n\n```text\nIntegration branch: fake\n```\n\nIntegration branch: feature/1-real\nIntegration branch: feature/2-later\n\n## Work items\n';
  assert.equal(parseState(text).header.get('Integration branch'), 'feature/1-real');
});
