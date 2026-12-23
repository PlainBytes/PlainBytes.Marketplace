// The skill's example marks, compared with the images they redraw.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { inspect } from '../plugins/plainbytes-style/skills/create-mark/scripts/inspect.mjs';
import { layoutMark, readMark } from '../plugins/plainbytes-style/skills/create-mark/scripts/mark-file.mjs';
import { pixels } from '../plugins/plainbytes-style/skills/create-mark/scripts/render.mjs';
import { decodePng } from './lib/png.ts';

const marks = fileURLToPath(new URL('../plugins/plainbytes-style/skills/create-mark/assets/marks/', import.meta.url));
const fixtures = fileURLToPath(new URL('./fixtures/marks/', import.meta.url));

/** The share of inked pixels whose shape may differ, in percent. */
const SHAPE_LIMITS: Record<string, number> = { plainbytes: 0.1, 'system-extensions': 0.1, 'brittle-chain': 0.5, whiphand: 0.1 };
const COLOUR_LIMIT = 8;

test('every example mark has an image to compare with', () => {
  assert.deepEqual(readdirSync(marks).sort(), Object.keys(SHAPE_LIMITS).map((n) => `${n}.mark.json`).sort());
  assert.deepEqual(readdirSync(fixtures).sort(), Object.keys(SHAPE_LIMITS).map((n) => `${n}.png`).sort());
});

for (const [name, limit] of Object.entries(SHAPE_LIMITS)) {
  test(`${name} matches its image and has no warnings`, (t) => {
    const mark = readMark(`${marks}${name}.mark.json`);
    const { width, height, rgba: expected } = decodePng(readFileSync(`${fixtures}${name}.png`));
    assert.equal(width, height);
    const actual = pixels(mark, width);
    let [ink, wrong, colour] = [0, 0, 0];
    const solid = (at: number) => actual[at + 3] === 255 && expected[at + 3] === 255;
    for (let at = 0; at < actual.length; at += 4) {
      const [a, e] = [actual[at + 3], expected[at + 3]];
      if (a > 127 || e > 127) ink++;
      if (Math.abs(a - e) > 127) wrong++;
      // Colours count away from edges only, where one layer's edge isn't blended into another.
      const row = width * 4;
      if (![at, at - 4, at + 4, at - row, at + row].every((i) => i >= 0 && i < actual.length && solid(i))) continue;
      const steps = [at - 4, at + 4, at - row, at + row].map((i) => Math.max(...[0, 1, 2].map((c) => Math.abs(expected[i + c] - expected[at + c]))));
      if (Math.max(...steps) > 6) continue;
      for (let c = 0; c < 3; c++) colour = Math.max(colour, Math.abs(actual[at + c] - expected[at + c]));
    }
    t.diagnostic(`shape differs in ${wrong} of ${ink} pixels, colour by at most ${colour}`);
    assert.ok(wrong / ink * 100 <= limit, `shape differs in ${wrong} of ${ink} pixels`);
    assert.ok(colour <= COLOUR_LIMIT, `colour differs by ${colour}`);
    assert.deepEqual(inspect(mark), []);
  });
}

test('the examples in the mark file reference can be drawn without warnings', () => {
  const reference = readFileSync(`${marks}../../references/mark-file.md`, 'utf8');
  const examples = [...reference.matchAll(/```json\n([\s\S]*?)```/g)].map((m) => m[1].trim());
  const [whole, gradient, path] = examples;
  assert.equal(examples.length, 3);
  const files = [JSON.parse(whole), JSON.parse(`{ "name": "a", "layers": [{ ${gradient}, "shapes": [${path}] }] }`)];
  for (const data of files) assert.deepEqual(inspect(layoutMark(data)), []);
});
