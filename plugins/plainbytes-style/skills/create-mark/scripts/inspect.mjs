// Finds details that look like mistakes: parts or gaps that are too thin, and glyphs that almost touch the outline.
import { CANVAS, HEXAGON, hexagon, OUTLINE_WIDTH } from './geometry.mjs';
import { coverage } from './render.mjs';

export const THIN = 8;
/** Just under BrittleChain, whose ring passes 10.9 units from the outline. */
export const NEAR = 10;
/** Rounding off a corner also leaves a speck. A shorter leftover only counts when it stands alone, like a dot. */
const SPECK = 12;
const SCALE = 2; // pixels per unit
const SIZE = CANVAS * SCALE;
/**
 * The round pen that must fit. Half a pixel under THIN, because a shape's edge can fall anywhere in a pixel.
 * So a width between 7 and 8 units is caught or not depending on where it lies, and 8 never warns.
 */
const PEN = THIN / 2 * SCALE - 0.5;

/** How far the pen reaches up and down at each distance to the side. */
const REACH = Array.from({ length: Math.floor(PEN) + 1 }, (_, dx) => Math.floor(Math.sqrt(PEN * PEN - dx * dx)));

/** Every pixel that lies within the pen's radius of a set pixel. */
function spread(mask) {
  const far = REACH[0] + 1;
  // The distance up or down to the nearest set pixel, counted no further than the pen reaches.
  const vertical = new Uint8Array(mask.length);
  for (let i = 0; i < mask.length; i++) vertical[i] = mask[i] ? 0 : i < SIZE ? far : Math.min(far, vertical[i - SIZE] + 1);
  for (let i = mask.length - SIZE - 1; i >= 0; i--) vertical[i] = Math.min(vertical[i], vertical[i + SIZE] + 1);
  const out = new Uint8Array(mask.length);
  for (let i = 0; i < mask.length; i++) {
    if (vertical[i] === far) continue;
    const x = i % SIZE;
    for (let dx = 0; dx < REACH.length && REACH[dx] >= vertical[i]; dx++) {
      if (x >= dx) out[i - dx] = 1;
      if (x + dx < SIZE) out[i + dx] = 1;
    }
  }
  return out;
}

const invert = (mask) => mask.map((v) => (v ? 0 : 1));

/** Groups of touching pixels, diagonals included. `alone` means that no pixel next to the group is in `others`. */
function groups(mask, others) {
  const seen = new Uint8Array(mask.length);
  const out = [];
  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || seen[start]) continue;
    const cells = [start];
    seen[start] = 1;
    let alone = true;
    let [x0, y0, x1, y1] = [SIZE, SIZE, 0, 0];
    for (let k = 0; k < cells.length; k++) {
      const [x, y] = [cells[k] % SIZE, Math.floor(cells[k] / SIZE)];
      [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
      for (let ny = Math.max(0, y - 1); ny <= Math.min(SIZE - 1, y + 1); ny++) {
        for (let nx = Math.max(0, x - 1); nx <= Math.min(SIZE - 1, x + 1); nx++) {
          const i = ny * SIZE + nx;
          if (others?.[i]) alone = false;
          if (mask[i] && !seen[i]) {
            seen[i] = 1;
            cells.push(i);
          }
        }
      }
    }
    const middle = (a, b) => Math.round((a + b + 1) / 2 / SCALE - CANVAS / 2) || 0;
    out.push({ cells, alone, length: Math.hypot(x1 - x0 + 1, y1 - y0 + 1) / SCALE, at: [middle(x0, x1), middle(y0, y1)] });
  }
  return out;
}

/** The places in the mask that the pen can't reach. */
function thin(mask) {
  const centres = invert(spread(invert(mask)));
  const reached = spread(centres);
  return groups(mask.map((v, i) => (v && !reached[i] ? 1 : 0)), reached).filter((g) => g.alone || g.length >= SPECK);
}

/** Four samples per pixel. A pixel that is exactly half covered is neither ink nor gap, so neither side gains by it. */
const HALF = 2;
const sampled = (parts) => coverage(parts, SIZE, 2);
const inked = (cover) => cover.map((v) => (v > HALF ? 1 : 0));

/**
 * Where the glyph comes closest to the outline: the distance and position in canvas units.
 * Pieces that touch the outline don't count. Returns null when no other piece is left.
 */
export function clearance(mark) {
  const masks = mark.layers.slice(1).map((l) => inked(sampled(l.parts)));
  const [slope, side] = [HEXAGON[1][0], HEXAGON[2][1]];
  const length = Math.hypot(slope, side);
  // Distance to the outline's inner edge: the nearer of its upright and its sloping sides.
  const distance = (x, y) => Math.min(slope - Math.abs(x), (2 * side * slope - Math.abs(x) * side - Math.abs(y) * slope) / length) - OUTLINE_WIDTH / 2;
  let closest = null;
  for (const g of groups(masks[0].map((_, i) => (masks.some((m) => m[i]) ? 1 : 0)))) {
    let best = null;
    for (const i of g.cells) {
      const [x, y] = [(i % SIZE + 0.5) / SCALE - CANVAS / 2, (Math.floor(i / SIZE) + 0.5) / SCALE - CANVAS / 2];
      const d = distance(x, y);
      if (!best || d < best.distance) best = { distance: d, at: [Math.round(x) || 0, Math.round(y) || 0] };
    }
    if (best.distance >= 1 && (!closest || best.distance < closest.distance)) closest = best;
  }
  return closest && { ...closest, distance: Math.round(closest.distance) };
}

/** Warnings for a laid-out mark, each with its position in canvas units. */
export function inspect(mark) {
  const [outline, ...layers] = mark.layers.map((l) => sampled(l.parts));
  const warnings = [];
  const place = ([x, y]) => `at [${x}, ${y}]`;
  const glyph = outline.map((_, i) => (layers.some((l) => l[i] > HALF) ? 1 : 0));
  const all = outline.map((v, i) => (v > HALF || glyph[i] ? 1 : 0));
  const gaps = outline.map((v, i) => (v < HALF && layers.every((l) => l[i] < HALF) ? 1 : 0));
  for (const g of thin(all)) warnings.push(`a part is thinner than ${THIN} units ${place(g.at)}`);
  for (const g of thin(gaps)) warnings.push(`a gap is thinner than ${THIN} units ${place(g.at)}`);

  const inner = -OUTLINE_WIDTH / 2;
  const outside = (d) => invert(inked(sampled([{ contours: [hexagon(d)], on: true }])));
  const [touching, close] = [outside(inner - 1), outside(inner - NEAR)];
  for (const g of groups(glyph)) {
    if (g.cells.some((i) => touching[i])) continue;
    const near = new Uint8Array(glyph.length);
    for (const i of g.cells) near[i] = close[i];
    for (const n of groups(near)) warnings.push(`the glyph stops less than ${NEAR} units from the outline ${place(n.at)}; let it touch or move it away`);
  }
  return warnings;
}
