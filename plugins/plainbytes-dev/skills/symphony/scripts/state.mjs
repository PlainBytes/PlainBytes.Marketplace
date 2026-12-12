// Reads a symphony state file, checks it, lists the work items that can move, and redraws its overview.
// Usage: node state.mjs check|ready|render <state file>
// Node built-ins only. The format is described in ../references/state-file.md.
import { readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const ITEM_STATUSES = ['upcoming', 'planned', 'in progress', 'done', 'blocked'];
export const OVERVIEW_START = '<!-- overview:start -->';
export const OVERVIEW_END = '<!-- overview:end -->';
const DEFAULT_SLOTS = 2;
const BAR_WIDTH = 16;

const isStepStatus = (s) => ['todo', 'doing', 'blocked', 'done'].includes(s) || /^review [1-3]\/3$/.test(s);
const START_LINE = /^<!-- overview:start -->[ \t]*$/m;
const END_LINE = /^<!-- overview:end -->[ \t]*$/m;
const lf = (text) => text.replace(/\r\n?/g, '\n');

/** Comma-separated values, splitting only on commas outside braces, so `src/{a,b}/x.ts` stays one glob. */
export function list(value) {
  const out = [];
  let depth = 0;
  let cur = '';
  for (const ch of value ?? '') {
    if (ch === '{') depth++;
    else if (ch === '}') depth = Math.max(0, depth - 1);
    if (ch === ',' && depth === 0) {
      out.push(cur);
      cur = '';
    } else cur += ch;
  }
  out.push(cur);
  return out.map((v) => v.trim()).filter((v) => v && v.toLowerCase() !== 'none');
}

/** Where the overview markers are, as whole lines, or null when they are missing or out of order. */
function markers(text) {
  const start = START_LINE.exec(text);
  if (!start) return null;
  const rest = text.slice(start.index + start[0].length);
  const end = END_LINE.exec(rest);
  if (!end) return null;
  return { startEnd: start.index + start[0].length, endStart: start.index + start[0].length + end.index };
}

/** A planned work item whose plan waits for the person's approval. It doesn't start until approved. */
export const awaitsApproval = (it) => it.planApproval === 'waiting';
/** A step that is committed: it has a Commit, or is done. */
export const isCommitted = (st) => st.commit !== '' || st.status === 'done';
/** A work item that is being planned: in progress, with no steps yet. It uses no build slot. */
export const isPlanning = (it) => it.status === 'in progress' && it.steps.length === 0;
/** A work item that holds its claim and a build slot: in progress with steps, or blocked with a branch. */
export const holdsSlot = (it) => (it.status === 'in progress' && it.steps.length > 0) || (it.status === 'blocked' && it.branch !== '');

/** Splits text into its title, header lines and level-2 sections, skipping fenced code. */
function sections(text) {
  const out = { title: '', header: [], sections: new Map() };
  let current = null;
  let fence = null;
  for (const line of text.split('\n')) {
    const f = line.match(/^(`{3,}|~{3,})/);
    if (f) {
      if (!fence) fence = f[1];
      else if (line.startsWith(fence) && line.trim() === fence) fence = null;
    }
    if (!fence && !f) {
      const h = line.match(/^## (.+?)\s*$/);
      if (h) {
        current = [];
        out.sections.set(h[1], current);
        continue;
      }
      const t = line.match(/^# (.+?)\s*$/);
      if (t && !current && !out.title) {
        out.title = t[1];
        continue;
      }
    }
    (current ?? out.header).push(line);
  }
  return out;
}

/** `- Key: value` lines as a map. */
function fields(lines) {
  const map = new Map();
  for (const line of lines) {
    const m = line.match(/^- ([^:]+):[ \t]*(.*)$/);
    if (m && !map.has(m[1].trim())) map.set(m[1].trim(), m[2].trim());
  }
  return map;
}

/** The parsed state file. Needs are resolved to item numbers; needs that match no item stay in unknownNeeds. */
export function parseState(input) {
  const text = lf(input);
  const m = markers(text);
  const s = sections(m ? text.slice(0, m.startEnd) + '\n' + text.slice(m.endStart) : text);
  const header = new Map();
  let headerFence = null;
  for (const line of s.header) {
    const f = line.match(/^(`{3,}|~{3,})/);
    if (f) {
      if (!headerFence) headerFence = f[1];
      else if (line.trim() === headerFence) headerFence = null;
      continue;
    }
    const m = !headerFence && line.match(/^([A-Z][^:]*):[ \t]*(.*)$/);
    if (m && !header.has(m[1].trim())) header.set(m[1].trim(), m[2].trim());
  }
  const items = [];
  let item = null;
  let step = null;
  let fence = null;
  for (const line of s.sections.get('Work items') ?? []) {
    const f = line.match(/^(`{3,}|~{3,})/);
    if (f && !fence) fence = f[1];
    else if (f && line.trim() === fence) fence = null;
    const ih = !fence && !f && line.match(/^### (\d+)\. (.+?)\s*$/);
    const sh = !fence && !f && line.match(/^#### (\d+)\. (.+?)\s*$/);
    if (fence || f) {
      // Fenced code belongs to no field.
    } else if (ih) {
      item = { num: Number(ih[1]), title: ih[2], lines: [], steps: [] };
      step = null;
      items.push(item);
    } else if (sh && item) {
      step = { num: Number(sh[1]), title: sh[2], lines: [] };
      item.steps.push(step);
    } else if (step) step.lines.push(line);
    else if (item) item.lines.push(line);
  }
  const parsed = items.map((it) => {
    const f = fields(it.lines);
    const issue = (f.get('Issue') ?? '').match(/^#(\d+)$/)?.[0] ?? null;
    return {
      num: it.num,
      title: it.title,
      status: f.get('Status') ?? '',
      issue,
      rawNeeds: list(f.get('Needs')),
      needs: [],
      unknownNeeds: [],
      branch: f.get('Branch') ?? '',
      claim: list(f.get('Claim')),
      risk: f.get('Risk') ?? '',
      merged: f.get('Merged') ?? '',
      planApproval: f.get('Plan approval') ?? '',
      steps: it.steps.map((st) => {
        const sf = fields(st.lines);
        return { num: st.num, title: st.title, status: sf.get('Status') ?? '', commit: sf.get('Commit') ?? '' };
      }),
    };
  });
  for (const it of parsed) {
    for (const ref of it.rawNeeds) {
      const byIssue = /^#\d+$/.test(ref) ? parsed.find((o) => o.issue === ref) : null;
      const n = ref.match(/^(?:item\s+)?(\d+)$/i);
      const target = byIssue ?? (n ? parsed.find((o) => o.num === Number(n[1])) : null);
      if (target) {
        if (!it.needs.includes(target.num)) it.needs.push(target.num);
      } else it.unknownNeeds.push(ref);
    }
  }
  const waiting = (s.sections.get('Decisions waiting') ?? []).flatMap((l) => {
    const m = l.match(/^- Item (\d+)\b/);
    return m ? [Number(m[1])] : [];
  });
  return {
    title: s.title,
    header,
    settings: fields(s.sections.get('Settings') ?? []),
    items: parsed,
    waiting,
    hasOverview: m !== null,
  };
}

/** How a work item is named in the overview: its issue when it has one, otherwise its item number. */
export const label = (item) => item.issue ?? `${item.num}.`;
const ref = (item) => item.issue ?? `item ${item.num}`;

const hasWildcard = (s) => /[*?[\]{}]/.test(s);

function segmentsOverlap(a, b) {
  const wa = hasWildcard(a);
  const wb = hasWildcard(b);
  if (!wa && !wb) return a === b;
  if (/[[\]{}]/.test(a + b)) return true;
  if (wa && wb) {
    const pa = a.split(/[*?]/);
    const pb = b.split(/[*?]/);
    const [x, y] = [pa[0], pb[0]];
    const [u, v] = [pa.at(-1), pb.at(-1)];
    return (x.startsWith(y) || y.startsWith(x)) && (u.endsWith(v) || v.endsWith(u));
  }
  const [glob, plain] = wa ? [a, b] : [b, a];
  const re = new RegExp(`^${glob.replace(/[.+^$()|\\]/g, '\\$&').replace(/\*/g, '[^/]*').replace(/\?/g, '[^/]')}$`);
  return re.test(plain);
}

function pathsOverlap(a, i, b, j) {
  if (i === a.length && j === b.length) return true;
  if (i < a.length && a[i] === '**') return pathsOverlap(a, i + 1, b, j) || (j < b.length && pathsOverlap(a, i, b, j + 1));
  if (j < b.length && b[j] === '**') return pathsOverlap(a, i, b, j + 1) || (i < a.length && pathsOverlap(a, i + 1, b, j));
  if (i === a.length || j === b.length) return false;
  return segmentsOverlap(a[i], b[j]) && pathsOverlap(a, i + 1, b, j + 1);
}

/** Splits a claim into segments. A path without wildcards, or ending in a slash, also claims everything below it. */
function segments(glob) {
  let g = glob.trim().replace(/^\.\//, '').replace(/\/+$/, '/');
  if (g.endsWith('/') || !hasWildcard(g)) g = `${g.replace(/\/$/, '')}/**`;
  return g.split('/').filter(Boolean);
}

/** Whether two globs could match the same file. Errs on the side of overlap when it can't tell. */
export function globsOverlap(a, b) {
  return pathsOverlap(segments(a), 0, segments(b), 0);
}

/** The pairs of globs, one from each claim, that overlap. */
export function claimOverlaps(a, b) {
  return a.flatMap((x) => b.filter((y) => globsOverlap(x, y)).map((y) => [x, y]));
}

/** Problems in a parsed state file, one line each. An empty list means the file is fine. */
export function checkState(state) {
  const problems = [];
  if (!state.hasOverview) problems.push(`the overview markers ${OVERVIEW_START} and ${OVERVIEW_END} are missing, each on a line of its own`);
  if (state.items.length === 0) problems.push('there are no work items under "## Work items"');
  const seen = new Set();
  for (const it of state.items) {
    const name = `item ${it.num} (${it.title})`;
    if (seen.has(it.num)) problems.push(`item number ${it.num} is used twice`);
    seen.add(it.num);
    if (!ITEM_STATUSES.includes(it.status)) problems.push(`${name} has status "${it.status}"; use ${ITEM_STATUSES.join(', ')}`);
    if (it.risk && !['low', 'high'].includes(it.risk)) problems.push(`${name} has risk "${it.risk}"; use low or high`);
    for (const n of it.unknownNeeds) problems.push(`${name} needs ${n}, which is not a work item`);
    if (it.needs.includes(it.num)) problems.push(`${name} needs itself`);
    for (const st of it.steps) {
      if (!isStepStatus(st.status)) problems.push(`${name}, step ${st.num} has status "${st.status}"; use todo, doing, review n/3, blocked or done`);
    }
    if (it.status === 'blocked' && !state.waiting.includes(it.num)) problems.push(`${name} is blocked but has no "- Item ${it.num}:" entry in Decisions waiting`);
    if (it.status === 'planned' && it.steps.length === 0) problems.push(`${name} is planned but has no steps`);
    if (it.planApproval && !awaitsApproval(it)) problems.push(`${name} has Plan approval "${it.planApproval}"; use waiting, or leave it empty once approved`);
    if (awaitsApproval(it) && it.status !== 'planned') problems.push(`${name} has Plan approval waiting but is ${it.status || 'without a status'}; only a planned item waits for approval`);
    if (['in progress', 'planned'].includes(it.status) && it.steps.length > 0 && it.claim.length === 0) problems.push(`${name} is ${it.status} with steps but has no Claim`);
    if (it.status === 'done') {
      const open = it.needs.map((n) => state.items.find((o) => o.num === n)).filter((o) => o.status !== 'done');
      for (const o of open) problems.push(`${name} is done but needs item ${o.num}, which is ${o.status || 'without a status'}`);
    }
  }
  const planning = state.items.filter(isPlanning);
  if (planning.length > 1) problems.push(`items ${planning.map((it) => it.num).join(', ')} are all being planned (in progress with no steps); plan one at a time`);
  for (const n of [...new Set(state.waiting)]) {
    const it = state.items.find((o) => o.num === n);
    if (!it) problems.push(`Decisions waiting has an entry for item ${n}, which is not a work item`);
    else if (it.status !== 'blocked') problems.push(`Decisions waiting has an entry for item ${n}, which is ${it.status || 'without a status'}, not blocked`);
  }
  for (const cycle of cycles(state.items)) problems.push(`dependency cycle: ${cycle.map((n) => `item ${n}`).join(' -> ')}`);
  const active = state.items.filter((it) => it.status === 'in progress' || holdsSlot(it));
  for (let i = 0; i < active.length; i++) {
    for (let j = i + 1; j < active.length; j++) {
      for (const [x, y] of claimOverlaps(active[i].claim, active[j].claim)) {
        problems.push(`items ${active[i].num} and ${active[j].num} both hold their claims, which overlap in ${x} and ${y}`);
      }
    }
  }
  return problems;
}

/** Each dependency cycle once, as the item numbers along it, ending where it started. */
export function cycles(items) {
  const byNum = new Map(items.map((it) => [it.num, it]));
  const state = new Map();
  const found = [];
  const path = [];
  const visit = (num) => {
    state.set(num, 'open');
    path.push(num);
    for (const n of byNum.get(num)?.needs ?? []) {
      if (n === num) continue;
      if (state.get(n) === 'open') found.push([...path.slice(path.indexOf(n)), n]);
      else if (!state.has(n)) visit(n);
    }
    path.pop();
    state.set(num, 'closed');
  };
  for (const it of items) if (!state.has(it.num)) visit(it.num);
  return found;
}

/**
 * The work item to plan next, and the planned ones that can start now, in item order.
 * Planning runs one item at a time and uses no build slot: nothing is listed to plan while an item is being planned.
 * Build slots and claims are held by items in progress with steps, and by blocked items with a branch.
 */
export function readyItems(state) {
  const done = new Set(state.items.filter((it) => it.status === 'done').map((it) => it.num));
  const needsDone = (it) => it.unknownNeeds.length === 0 && it.needs.every((n) => done.has(n));
  const planning = state.items.filter(isPlanning);
  const plan = planning.length ? [] : state.items.filter((it) => it.status === 'upcoming' && needsDone(it)).slice(0, 1);
  const slotsSetting = Number.parseInt(state.settings.get('Parallel work items') ?? '', 10);
  const slots = Number.isInteger(slotsSetting) && slotsSetting > 0 ? slotsSetting : DEFAULT_SLOTS;
  const busy = state.items.filter(holdsSlot);
  const start = [];
  const awaiting = state.items.filter((o) => o.status === 'planned' && awaitsApproval(o));
  for (const it of state.items.filter((o) => o.status === 'planned' && !awaitsApproval(o))) {
    if (busy.length + start.length >= slots) break;
    if (!needsDone(it)) continue;
    if ([...busy, ...start].some((o) => claimOverlaps(it.claim, o.claim).length > 0)) continue;
    start.push(it);
  }
  return { plan, planning, start, awaiting, slots, free: Math.max(0, slots - busy.length) };
}

function bar(done, total) {
  const filled = total === 0 ? 0 : Math.round((BAR_WIDTH * done) / total);
  return '█'.repeat(filled) + '░'.repeat(BAR_WIDTH - filled);
}

/** The text tree of the dependency paths. An item with several needs is drawn under its first need. */
export function tree(items) {
  const byNum = new Map(items.map((it) => [it.num, it]));
  const sorted = [...items].sort((a, b) => a.num - b.num);
  const childrenOf = (num) => sorted.filter((it) => it.needs.includes(num) && it.num !== num);
  const rows = [];
  const printed = new Set();
  const onPath = new Set();
  const visit = (it, lead, indent) => {
    printed.add(it.num);
    onPath.add(it.num);
    const notes = [];
    if (it.needs.length > 1) notes.push(`needs ${it.needs.map((n) => ref(byNum.get(n))).join(', ')}`);
    if (it.status === 'blocked') notes.push('waiting on you, see Decisions waiting');
    rows.push({
      text: `${lead}${label(it)} ${it.title}`,
      status: isPlanning(it) ? 'in progress (planning)' : it.status === 'planned' && awaitsApproval(it) ? 'planned (awaiting approval)' : it.status,
      boxes: it.steps.map((st) => (isCommitted(st) ? '■' : '□')).join(''),
      note: notes.join('; '),
    });
    const kids = childrenOf(it.num);
    kids.forEach((kid, i) => {
      const last = i === kids.length - 1;
      const branch = indent + (last ? '└── ' : '├── ');
      const next = indent + (last ? '    ' : '│   ');
      if (kid.needs[0] === it.num && !printed.has(kid.num) && !onPath.has(kid.num)) visit(kid, branch, next);
      else rows.push({ text: `${branch}${label(kid)} ${kid.title} (${printed.has(kid.num) ? 'above' : 'below'})` });
    });
    onPath.delete(it.num);
  };
  for (const it of sorted) if (it.needs.length === 0) visit(it, '', '');
  for (const it of sorted) if (!printed.has(it.num)) visit(it, '', '');
  const full = rows.filter((r) => r.status !== undefined);
  const width = Math.max(0, ...full.map((r) => r.text.length)) + 5;
  const statusWidth = Math.max(13, ...full.map((r) => (r.status || '?').length)) + 1;
  return rows.map((r) => {
    if (r.status === undefined) return r.text;
    const dots = '.'.repeat(Math.max(1, width - r.text.length - 2));
    const line = `${r.text} ${dots} ${(r.status || '?').padEnd(statusWidth)}${r.boxes}${r.note ? `  ${r.note}` : ''}`;
    return line.trimEnd();
  });
}

const STATUS_CLASS = { done: 'done', 'in progress': 'progress', planned: 'planned', upcoming: 'upcoming', blocked: 'blocked' };

/** A Mermaid flowchart of the work items and their needs, with a class per status. */
export function mermaid(items) {
  const sorted = [...items].sort((a, b) => a.num - b.num);
  const lines = ['flowchart LR'];
  for (const it of sorted) {
    const text = `${label(it)} ${it.title}`.replace(/"/g, '#quot;');
    lines.push(`  w${it.num}["${text}"]:::${STATUS_CLASS[it.status] ?? 'upcoming'}`);
  }
  for (const it of sorted) for (const n of it.needs) lines.push(`  w${n} --> w${it.num}`);
  lines.push(
    '  classDef done fill:#e3f1e6,stroke:#2f7d43,color:#1b1b1b',
    '  classDef progress fill:#e2ecf8,stroke:#2b5fa8,color:#1b1b1b',
    '  classDef planned fill:#f7f0dc,stroke:#8a6d1f,color:#1b1b1b',
    '  classDef upcoming fill:#f2f2f2,stroke:#8c8c8c,color:#1b1b1b',
    '  classDef blocked fill:#f8e3e1,stroke:#a8362b,color:#1b1b1b',
  );
  return lines.join('\n');
}

/** The overview that goes between the markers, without the markers. */
export function overview(state) {
  const count = (s) => state.items.filter((it) => it.status === s).length;
  const total = state.items.length;
  const steps = state.items.flatMap((it) => it.steps);
  // Each step counts once. A step in review counts as in review, even with a Commit; other committed steps count as committed.
  const inReview = (st) => st.status.startsWith('review ');
  const committed = steps.filter((st) => isCommitted(st) && !inReview(st)).length;
  const stepCount = (test) => steps.filter((st) => !isCommitted(st) && test(st.status)).length;
  const stepCounts = [
    `${stepCount((x) => x === 'doing')} doing`,
    `${steps.filter(inReview).length} in review`,
    `${stepCount((x) => x === 'blocked')} blocked`,
    `${stepCount((x) => x === 'todo')} todo`,
  ].join(' · ');
  return [
    '```text',
    `Work items  ${bar(count('done'), total)}  ${count('done')}/${total} done · ${count('in progress')} in progress · ${count('planned')} planned · ${count('upcoming')} upcoming · ${count('blocked')} blocked`,
    `Steps       ${bar(committed, steps.length)}  ${committed}/${steps.length} committed · ${stepCounts}`,
    '',
    ...tree(state.items),
    '```',
    '',
    '```mermaid',
    mermaid(state.items),
    '```',
  ].join('\n');
}

/** The state file with its overview redrawn. Only the text between the markers changes. */
export function render(input) {
  const text = lf(input);
  const m = markers(text);
  if (!m) throw new Error(`the overview markers ${OVERVIEW_START} and ${OVERVIEW_END} are missing, each on a line of its own`);
  return `${text.slice(0, m.startEnd)}\n${overview(parseState(text))}\n${text.slice(m.endStart)}`;
}

function formatReady({ plan, planning, start, awaiting, slots, free }) {
  const line = (it) => `- ${label(it)} ${it.title}`;
  return [
    'Plan next:',
    ...(plan.length ? plan.map(line) : planning.length ? planning.map((it) => `${line(it)} is being planned`) : ['- none']),
    `Start now (${free} of ${slots} slots free):`,
    ...(start.length ? start.map(line) : ['- none']),
    ...(awaiting.length ? ['Plan awaiting approval:', ...awaiting.map(line)] : []),
  ].join('\n');
}

// Compared by path, not import.meta.main, so the script still runs on Node before 24.2.
const isMain = (() => {
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
})();

if (isMain) {
  const [command, file] = process.argv.slice(2);
  if (!['check', 'ready', 'render'].includes(command) || !file) {
    process.stderr.write('Usage: node state.mjs check|ready|render <state file>\n');
    process.exit(2);
  }
  let text;
  try {
    text = readFileSync(file, 'utf8');
  } catch (e) {
    process.stderr.write(`Can't read ${file}: ${e.message}\n`);
    process.exit(2);
  }
  if (command === 'check') {
    const problems = checkState(parseState(text));
    if (problems.length) {
      process.stdout.write(`${problems.map((p) => `- ${p}`).join('\n')}\n`);
      process.exit(1);
    }
    process.stdout.write('No problems found.\n');
  } else if (command === 'ready') {
    process.stdout.write(`${formatReady(readyItems(parseState(text)))}\n`);
  } else {
    try {
      const next = render(text);
      if (next !== text) writeFileSync(file, next);
      process.stdout.write(next === text ? 'Overview unchanged.\n' : 'Overview updated.\n');
    } catch (e) {
      process.stderr.write(`${e.message}\n`);
      process.exit(1);
    }
  }
}
