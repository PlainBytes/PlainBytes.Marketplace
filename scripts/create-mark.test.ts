import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { clipToHexagon, disc, gear, meshGear, path, pitchRadius, radians } from '../plugins/plainbytes-style/skills/create-mark/scripts/geometry.mjs';
import { clearance, inspect } from '../plugins/plainbytes-style/skills/create-mark/scripts/inspect.mjs';
import { layoutMark, MarkError } from '../plugins/plainbytes-style/skills/create-mark/scripts/mark-file.mjs';
import { SURFACES } from '../plugins/plainbytes-style/skills/create-mark/scripts/preview.mjs';
import { COLOURS, ico, pixels, png, svg } from '../plugins/plainbytes-style/skills/create-mark/scripts/render.mjs';
import { decodePng } from './lib/png.ts';

const skill = fileURLToPath(new URL('../plugins/plainbytes-style/skills/create-mark/', import.meta.url));
const script = join(skill, 'scripts/mark.mjs');
const temps: string[] = [];
after(() => { for (const d of temps) rmSync(d, { recursive: true, force: true }); });
function temp(): string {
  const d = mkdtempSync(join(tmpdir(), 'create-mark-'));
  temps.push(d);
  return d;
}

function area(contour: number[][]): number {
  return Math.abs(contour.reduce((sum, [x, y], i) => {
    const [nx, ny] = contour[(i + 1) % contour.length];
    return sum + x * ny - nx * y;
  }, 0)) / 2;
}

type Json = Record<string, unknown>;
const mark = (...shapes: Json[]) => ({ name: 'demo', layers: [{ shapes }] });
const dot: Json = { shape: 'disc', at: [0, 0], radius: 60 };
const problems = (data: unknown): string[] => {
  try {
    layoutMark(data);
  } catch (e) {
    assert.ok(e instanceof MarkError, String(e));
    return e.problems;
  }
  return [];
};
/** Opacity at a point in canvas units. */
function inkAt(data: unknown, points: number[][]): boolean[] {
  const rgba = pixels(layoutMark(data), 800);
  return points.map(([x, y]) => rgba[((y + 400) * 800 + x + 400) * 4 + 3] > 127);
}
const run = (...args: string[]) => spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });
function markFile(dir: string, data: unknown, name = 'demo.mark.json'): string {
  writeFileSync(join(dir, name), JSON.stringify(data));
  return join(dir, name);
}

test('every shape draws where it should', () => {
  const at = (shape: Json, points: number[][]) => inkAt(mark(shape), points);
  assert.deepEqual(at({ ...dot, hole: 30 }, [[0, 0], [45, 0], [70, 0]]), [false, true, false]);
  assert.deepEqual(at({ shape: 'polygon', points: [[0, -80], [80, 0], [0, 80], [-80, 0]] }, [[0, 0], [60, 60]]), [true, false]);
  assert.deepEqual(at({ shape: 'bar', from: [-100, 0], to: [100, 0], width: 40 }, [[90, 15], [90, 25], [110, 0]]), [true, false, false]);
  assert.deepEqual(at({ shape: 'rect', at: [0, 0], size: [100, 60], radius: 30 }, [[0, 25], [48, 28], [45, 0]]), [true, false, true]);
  assert.deepEqual(at({ shape: 'gear', at: [0, 0], teeth: 12 }, [[0, -155], [40, -150], [155, 0]]), [true, false, true]);
  assert.deepEqual(at({ shape: 'gear', at: [0, 0], teeth: 12, rotate: 15 }, [[0, -155], [40, -150]]), [false, true]);
});

test('a path reads every command it documents', () => {
  const size = (d: string) => path(d).reduce((sum: number, c: number[][]) => sum + area(c), 0);
  assert.equal(size('M0 0 L100 0 L100 50 L0 50 Z'), 5000);
  assert.equal(size('M0,0H100V50H0Z'), 5000);
  assert.equal(size('M0 0 100 0 100 50 0 50Z M200 0H210V10H200Z'), 5100);
  assert.ok(Math.abs(size('M-100 0 A100 100 0 0 1 100 0 A100 100 0 0 1 -100 0 Z') - Math.PI * 1e4) < 5);
  assert.ok(Math.abs(size('M-100 0 A100 100 0 0 0 100 0 Z') - Math.PI * 5e3) < 5);
  assert.ok(Math.abs(size('M0 0 Q50 100 100 0 Z') - 1e4 / 3) < 5);
  assert.ok(Math.abs(size('M0 0 C0 100 100 100 100 0 Z') - 6000) < 5);
  assert.throws(() => path('m0 0 l10 0'), /path command m is not supported/);
  assert.throws(() => path('M0 0 L10'), /needs 2 numbers/);
  assert.throws(() => path('M0 0 A50 50 0 7 3 50 0'), /0 or 1 for its two flags/);
  assert.throws(() => path('M0 0 L1e9 0'), /number beyond 2000/);
  assert.throws(() => path('L10 10'), /must start with M/);
  assert.throws(() => path('M0 0 L10 10 # 5'), /unexpected|needs 2 numbers/);
});

test('a shape that crosses itself is filled', () => {
  const hourglass = { shape: 'polygon', points: [[-80, -80], [80, -80], [-80, 80], [80, 80]] };
  assert.deepEqual(inkAt(mark(hourglass), [[0, -60], [0, 60], [-60, 0]]), [true, true, false]);
});

test('cut removes, in order, and only from its own layer', () => {
  const cut = { shape: 'disc', at: [0, 0], radius: 30, cut: true };
  assert.deepEqual(inkAt(mark(dot, cut), [[0, 0], [45, 0]]), [false, true]);
  assert.deepEqual(inkAt(mark(cut, dot), [[0, 0]]), [true]);
  assert.deepEqual(inkAt({ name: 'demo', layers: [{ shapes: [dot] }, { shapes: [{ ...dot, at: [100, 0] }, { ...cut, radius: 50 }] }] }, [[0, 0]]), [true]);
});

test('mirror draws the shape on both sides, cuts included', () => {
  assert.deepEqual(inkAt(mark({ ...dot, at: [100, 0], hole: 20, mirror: true }), [[100, 40], [-100, 40], [100, 0], [-100, 0]]), [true, true, false, false]);
  // The two bodies overlap, and neither may fill the other's hole.
  assert.deepEqual(inkAt(mark({ ...dot, at: [40, 0], radius: 100, hole: 30, mirror: true }), [[40, 0], [-40, 0], [0, 0]]), [false, false, true]);
});

test('meshed gears never overlap, whatever their teeth and angle', () => {
  for (const [a, b, angle, turn] of [[12, 7, 30, 0], [9, 5, 59.5, 10], [10, 6, 200, 33], [7, 20, -75, 5]]) {
    const partner = { at: [0, 0] as [number, number], teeth: a, scale: 1, phase: radians(turn - 90) };
    const placed = meshGear(partner, radians(angle), b, 4);
    assert.ok(Math.abs(Math.hypot(placed.at[0], placed.at[1]) - pitchRadius(a + b, 1) - 4) < 1e-9);
    const inside = ([x, y]: number[], c: number[][]) => {
      let odd = false;
      c.forEach(([x0, y0], i) => {
        const [x1, y1] = c[(i + 1) % c.length];
        if ((y0 > y) !== (y1 > y) && x < x0 + (y - y0) * (x1 - x0) / (y1 - y0)) odd = !odd;
      });
      return odd;
    };
    const [one] = gear([0, 0], a, 1, partner.phase);
    const [two] = gear(placed.at as [number, number], b, 1, placed.phase);
    assert.ok(!one.some((p: number[]) => inside(p, two)) && !two.some((p: number[]) => inside(p, one)), `${a} and ${b} teeth at ${angle}`);
    // The teeth do reach into each other, or they would not mesh.
    assert.ok(Math.hypot(placed.at[0], placed.at[1]) < pitchRadius(a + b, 1) + 25);
  }
});

test('the glyph is cropped at the hexagon', () => {
  assert.deepEqual(inkAt(mark({ shape: 'bar', from: [0, 0], to: [390, 0], width: 40 }), [[200, 0], [262, 0], [270, 0]]), [true, true, false]);
  assert.ok(Math.abs(area(clipToHexagon(disc([0, 0], 1000)[0])) - 229500) < 1);
  assert.equal(area(clipToHexagon(disc([600, 0], 100)[0])), 0);
});

test('a layer without a gradient gets one centred on what it draws', () => {
  const { layers } = layoutMark(mark({ ...dot, at: [40, -20], radius: 100 }));
  const { center, length } = layers[1].gradient;
  assert.ok(Math.hypot(center[0] - 40, center[1] + 20) < 0.1);
  assert.ok(Math.abs(length - 140) < 0.1);
});

test('a mark file with mistakes says what is wrong and where', () => {
  const says = (data: unknown, expected: RegExp) => assert.match(problems(data).join('\n'), expected);
  assert.deepEqual(problems(mark(dot)), []);
  says([], /mark: must be an object/);
  says({ name: 'Demo Mark', layers: [{ shapes: [dot] }] }, /"name" must be lowercase/);
  says({ name: '../demo', layers: [{ shapes: [dot] }] }, /"name" must be lowercase/);
  says({ ...mark(dot), colour: 'red' }, /mark: unknown field "colour"/);
  says({ name: 'demo', layers: [{ shapes: [dot], gradient: { center: [0, 0], length: 10, angle: 5 } }] }, /layers\[0\]\.gradient: unknown field "angle"/);
  says(mark({ shape: 'star' }), /layers\[0\]\.shapes\[0\]: "shape" must be one of gear, disc/);
  says(mark({ shape: 'constructor' }), /"shape" must be one of/);
  says(mark({ ...dot, fill: 'red' }), /unknown field "fill"/);
  says(mark({ shape: 'disc', at: [0, 0] }), /"radius" is missing/);
  says(mark({ ...dot, radius: -1 }), /"radius" must be a number above 0/);
  says(mark({ ...dot, hole: 60 }), /"hole" must be smaller/);
  says(mark(dot, { ...dot, hole: 10, cut: true }), /"hole" can't be used with "cut"/);
  says(mark({ shape: 'gear', teeth: 4, at: [0, 0] }), /"teeth" must be a whole number from 5 to 60/);
  says(mark({ shape: 'gear', teeth: 8 }), /needs "at" or "mesh"/);
  says(mark({ shape: 'gear', teeth: 8, mesh: { with: 'main', angle: 0 } }), /needs an earlier gear with the id "main"/);
  says(mark({ id: 'main', shape: 'gear', teeth: 8, at: [0, 0] }, { shape: 'gear', teeth: 8, scale: 2, mesh: { with: 'main', angle: 0 } }), /"scale" can't be used with "mesh"/);
  says(mark({ id: 'a', shape: 'gear', teeth: 8, at: [0, 0] }, { id: 'a', shape: 'gear', teeth: 8, at: [0, 0] }), /the id "a" is already used/);
  says(mark({ shape: 'rect', at: [0, 0], size: [40, 20], radius: 11 }), /more than half the shorter side/);
  says(mark({ shape: 'bar', from: [0, 0], to: [0, 0], width: 5 }), /same point/);
  says(mark({ shape: 'path', d: 'M0 0 l5 5' }), /path command l is not supported/);
  says(mark({ ...dot, at: [600, 0] }), /outside the hexagon/);
  says(mark({ ...dot, cut: true }), /layers\[0\]: draws nothing/);
  says(mark(dot, { ...dot, radius: 80, cut: true }), /layers\[0\]: draws nothing/);
  says({ name: 'favicon', layers: [{ shapes: [dot] }] }, /not "favicon"/);
  says({ name: 'demo', layers: [] }, /"layers" must be a list with at least one entry/);
  says({ name: 'demo', layers: [{ shapes: [dot], gradient: 5 }] }, /"gradient" must be an object/);
  says({ name: 'demo', layers: [{ shapes: [dot], gradient: { center: [0, 0], length: 1 } }] }, /"length" must be a number from 10 to 2000/);
  says(mark({ ...dot, at: [0] }), /"at" must be a point/);
  says(mark({ ...dot, id: 5 }), /"id" must be text/);
  says(mark({ ...dot, cut: 'yes' }), /"cut" must be true or false/);
  says(mark({ shape: 'polygon', points: [[0, 0], [1, 1]] }), /"points" must be a list of at least three points/);
  says(mark({ shape: 'rect', at: [0, 0], size: [10, 0] }), /"size" must be a width and height above 0/);
  says(mark({ shape: 'gear', teeth: 8, at: [0, 0], rotate: 1e9 }), /"rotate" must be a number between -2000 and 2000/);
  says(mark({ shape: 'gear', teeth: 12, at: [0, 0], hole: 145 }), /"hole" leaves only loose teeth/);
  for (const extra of [{ at: [0, 0] }, { rotate: 5 }]) {
    says(mark({ id: 'main', shape: 'gear', teeth: 8, at: [0, 0] }, { shape: 'gear', teeth: 8, mesh: { with: 'main', angle: 0 }, ...extra }), new RegExp(`"${Object.keys(extra)[0]}" can't be used with "mesh"`));
  }
});

test('warnings point at thin parts, thin gaps and near misses', () => {
  const warns = (...shapes: Json[]) => inspect(layoutMark(mark(...shapes))).join('\n');
  assert.equal(warns(dot), '');
  assert.match(warns({ shape: 'bar', from: [-100, 0], to: [100, 0], width: 5 }), /a part is thinner than 8 units at \[0, 0\]/);
  assert.equal(warns({ shape: 'bar', from: [-100, 0], to: [100, 0], width: 9 }), '');
  assert.match(warns({ shape: 'rect', at: [-53, 0], size: [100, 100], mirror: true }), /a gap is thinner than 8 units at \[0, 0\]/);
  assert.equal(warns({ shape: 'rect', at: [-55, 0], size: [100, 100], mirror: true }), '');
  assert.match(warns({ shape: 'bar', from: [0, 0], to: [238, 0], width: 40 }), /stops less than 10 units from the outline at \[23\d, 0\]/);
  assert.equal(warns({ shape: 'bar', from: [0, 0], to: [260, 0], width: 40 }), '');
  // Wherever it falls between pixels, and at any angle.
  for (const shift of [0.25, 0.5]) {
    const across = (width: number) => ({ shape: 'bar', from: [-100, shift], to: [100, shift], width });
    assert.match(warns(across(6.9)), /a part is thinner/, `6.9 wide at ${shift}`);
    assert.equal(warns(across(8)), '', `8 wide at ${shift}`);
    const block = { shape: 'rect', at: [0, 0], size: [200, 200] };
    const slit = (width: number) => ({ shape: 'bar', from: [shift, -120], to: [shift, 120], width, cut: true });
    assert.match(warns(block, slit(6.9)), /a gap is thinner/, `gap of 6.9 at ${shift}`);
    assert.equal(warns(block, slit(8)), '', `gap of 8 at ${shift}`);
  }
  for (const angle of [20, 45]) {
    const end = [100 * Math.cos(radians(angle)), 100 * Math.sin(radians(angle))];
    const bar = (width: number) => ({ shape: 'bar', from: [-end[0], -end[1]], to: end, width });
    assert.match(warns(bar(6.9)), /a part is thinner/, `6.9 wide at ${angle} degrees`);
    assert.equal(warns(bar(8.5)), '', `8.5 wide at ${angle} degrees`);
  }
  // Dots and pinholes are thin too.
  assert.match(warns({ ...dot, radius: 3 }), /a part is thinner than 8 units at \[0, 0\]/);
  assert.match(warns({ ...dot, hole: 3 }), /a gap is thinner than 8 units at \[0, 0\]/);
});

test('clearance finds the closest place to the outline', () => {
  const closest = (...shapes: Json[]) => clearance(layoutMark(mark(...shapes)));
  assert.deepEqual(closest({ shape: 'rect', at: [100, 0], size: [200, 100] })?.distance, 47);
  // A page shape is closest at a top corner, although its sides are further in.
  const page = closest({ shape: 'polygon', points: [[-140, -190], [60, -190], [140, -110], [140, 140], [-140, 140]] });
  assert.equal(page?.distance, 16);
  assert.deepEqual(page?.at, [-140, -190]);
  // A part that runs into the outline is left out.
  const lead = { shape: 'bar', from: [150, 0], to: [260, 0], width: 40 };
  assert.equal(closest(lead), null);
  assert.equal(closest(lead, { shape: 'rect', at: [0, 0], size: [200, 100] })?.distance, 147);
});

test('the same file always gives the same picture', () => {
  const [a, b] = [layoutMark(mark(dot)), layoutMark(mark(dot))];
  assert.equal(svg(a), svg(b));
  assert.deepEqual(pixels(a, 128), pixels(b, 128));
});

test('PNG, ICO and SVG files are well formed', () => {
  const m = layoutMark(mark(dot));
  const file = png(m, 64);
  const { width, height, rgba } = decodePng(file);
  assert.deepEqual([width, height], [64, 64]);
  assert.deepEqual(rgba, pixels(m, 64));
  assert.equal(rgba[3], 0, 'the corner is transparent');

  const icon = ico(m, [16, 32]);
  assert.deepEqual([icon.readUInt16LE(0), icon.readUInt16LE(2), icon.readUInt16LE(4)], [0, 1, 2]);
  [16, 32].forEach((size, i) => {
    const at = 6 + 16 * i;
    const image = icon.subarray(icon.readUInt32LE(at + 12), icon.readUInt32LE(at + 12) + icon.readUInt32LE(at + 8));
    assert.equal(icon[at], size);
    assert.equal(decodePng(image).width, size);
  });

  const picture = svg(m);
  const ids = [...picture.matchAll(/ id="([^"]+)"/g)].map((x) => x[1]);
  assert.ok(ids.length > 0 && ids.every((id) => id.startsWith('demo-')) && new Set(ids).size === ids.length);
  for (const [, id] of picture.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(id), id);
  assert.doesNotMatch(picture, /NaN|undefined|Infinity/);
});

test('check reports every file and fails on errors only', () => {
  const dir = temp();
  const good = markFile(dir, mark(dot), 'good.json');
  const thin = markFile(dir, mark({ shape: 'bar', from: [-100, 0], to: [100, 0], width: 5 }), 'thin.json');
  const warned = run('check', good, thin);
  assert.equal(warned.status, 0);
  assert.match(warned.stdout, /ok: .*good\.json/);
  assert.match(warned.stdout, /space: .*good\.json: the glyph is closest to the outline at \[-?\d+, -?\d+\], 187 units away/);
  assert.match(warned.stdout, /warning: .*thin\.json: a part is thinner/);
  const failed = run('check', good, markFile(dir, {}, 'bad.json'), join(dir, 'none.json'));
  assert.equal(failed.status, 1);
  assert.match(failed.stderr, /bad\.json: mark: "name" is missing/);
  assert.match(failed.stderr, /none\.json: file not found/);
  writeFileSync(join(dir, 'broken.json'), '{');
  assert.match(run('check', join(dir, 'broken.json')).stderr, /can't be read/);
});

test('build writes the files, and replaces different ones only with --force', () => {
  const dir = temp();
  const out = join(dir, 'out');
  const file = markFile(dir, mark(dot));
  assert.equal(run('build', file, '--out', out).status, 0);
  assert.deepEqual(readdirSync(out).sort(), ['demo-128.png', 'demo.png', 'demo.svg', 'favicon.ico', 'favicon.png']);
  assert.equal(decodePng(readFileSync(join(out, 'demo.png'))).width, 1024);
  assert.equal(run('build', file, '--out', out).status, 0, 'the same files are not a conflict');

  writeFileSync(join(out, 'favicon.png'), 'mine');
  rmSync(join(out, 'demo.svg'));
  const refused = run('build', file, '--out', out);
  assert.equal(refused.status, 1);
  assert.match(refused.stderr, /favicon\.png already exists and is different/);
  assert.equal(readFileSync(join(out, 'favicon.png'), 'utf8'), 'mine');
  assert.ok(!existsSync(join(out, 'demo.svg')), 'nothing is written');
  assert.equal(run('build', file, '--out', out, '--force').status, 0);
  assert.equal(decodePng(readFileSync(join(out, 'favicon.png'))).width, 64);
});

test('preview draws a column per mark and names them', () => {
  const dir = temp();
  const other = markFile(dir, { ...mark(dot), name: 'other' }, 'other.json');
  const result = run('preview', markFile(dir, mark(dot)), other, '--out', join(dir, 'new/sheet.png'));
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /columns, left to right: demo, other/);
  const { width, height } = decodePng(readFileSync(join(dir, 'new/sheet.png')));
  assert.deepEqual([width, height], [680, 920]);
});

test('preview replaces its own sheets and nothing else', () => {
  const dir = temp();
  const file = markFile(dir, mark(dot));
  const source = readFileSync(file, 'utf8');
  assert.match(run('preview', file, '--out', file).stderr, /must end in \.png/);
  assert.equal(readFileSync(file, 'utf8'), source);
  const logo = join(dir, 'logo.png');
  writeFileSync(logo, png(layoutMark(mark(dot)), 64));
  const refused = run('preview', file, '--out', logo);
  assert.equal(refused.status, 1);
  assert.match(refused.stderr, /not a preview sheet/);
  assert.equal(decodePng(readFileSync(logo)).width, 64);
  for (let i = 0; i < 2; i++) assert.equal(run('preview', file, '--out', join(dir, 'sheet.png')).status, 0);
});

test('an output path that can\'t be written is a plain error', () => {
  const dir = temp();
  const result = run('build', markFile(dir, mark(dot)), '--out', join(dir, 'demo.mark.json'));
  assert.equal(result.status, 1);
  assert.match(result.stderr, /error: can't write to/);
  assert.doesNotMatch(result.stderr, /\n\s+at /);
});

test('wrong arguments print the usage', () => {
  for (const args of [[], ['check'], ['draw', 'x.json'], ['build', 'x.json'], ['build', 'a.json', 'b.json', '--out', 'x'], ['preview', 'x.json'], ['check', 'x.json', '--nope']]) {
    const result = run(...args);
    assert.equal(result.status, 2, args.join(' '));
    assert.match(result.stderr, /Usage: node mark\.mjs/);
  }
});

const uiTokens = fileURLToPath(new URL('../../PlainBytes.Ui/tokens.json', import.meta.url));
test('the colours match the style guide', { skip: !existsSync(uiTokens) && 'PlainBytes.Ui not checked out' }, () => {
  const values = new Map<string, unknown>();
  (function walk(node: unknown) {
    if (Array.isArray(node)) node.forEach(walk);
    else if (node && typeof node === 'object') {
      const { name, value } = node as { name?: unknown; value?: unknown };
      if (typeof name === 'string' && value !== undefined) values.set(name, value);
      Object.values(node).forEach(walk);
    }
  })(JSON.parse(readFileSync(uiTokens, 'utf8')));
  const hex = (name: string) => {
    const v = values.get(name);
    return typeof v === 'string' ? v : (v as { light: string }).light;
  };
  assert.deepEqual(COLOURS, [hex('logo-indigo'), hex('logo-magenta')]);
  const { light, dark } = values.get('surface') as { light: string; dark: string };
  assert.deepEqual(SURFACES, [light, dark]);
});
