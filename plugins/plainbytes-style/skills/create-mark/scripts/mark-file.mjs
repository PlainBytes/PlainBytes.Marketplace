// Reads a mark file and works out what to draw. The format is described in ../references/mark-file.md.
import { readFileSync } from 'node:fs';
import {
  bar, clipToHexagon, disc, gear, GRADIENT_ANGLE, hexagon, LIMIT, meshGear, mirror, OUTLINE_WIDTH, path, radians, rect, rootRadius,
} from './geometry.mjs';
import { coverage } from './render.mjs';

const OUTLINE_GRADIENT = { center: [0, 0], length: 516 };

/** A list of problems with a mark file, as one error. */
export class MarkError extends Error {
  constructor(problems) {
    super(problems.join('\n'));
    this.problems = problems;
  }
}

const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNumber = (v) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= LIMIT;
const number = { ok: isNumber, says: `must be a number between -${LIMIT} and ${LIMIT}` };
const positive = { ok: (v) => isNumber(v) && v > 0, says: `must be a number above 0, up to ${LIMIT}` };
const gradientLength = { ok: (v) => isNumber(v) && v >= 10, says: `must be a number from 10 to ${LIMIT}` };
const point = { ok: (v) => Array.isArray(v) && v.length === 2 && v.every(isNumber), says: 'must be a point like [0, 0]' };
const size = { ok: (v) => Array.isArray(v) && v.length === 2 && v.every(positive.ok), says: 'must be a width and height above 0, like [40, 20]' };
const points = { ok: (v) => Array.isArray(v) && v.length > 2 && v.every(point.ok), says: 'must be a list of at least three points' };
const flag = { ok: (v) => typeof v === 'boolean', says: 'must be true or false' };
const text = { ok: (v) => typeof v === 'string' && v !== '', says: 'must be text' };
const teeth = { ok: (v) => Number.isInteger(v) && v >= 5 && v <= 60, says: 'must be a whole number from 5 to 60' };
const list = { ok: (v) => Array.isArray(v) && v.length > 0, says: 'must be a list with at least one entry' };
const object = { ok: isObject, says: 'must be an object' };
const name = { ok: (v) => typeof v === 'string' && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(v) && v !== 'favicon', says: 'must be lowercase words joined by hyphens, like "system-extensions", and not "favicon"' };

const optional = (rule) => ({ ...rule, optional: true });
const COMMON = { shape: text, id: optional(text), cut: optional(flag), mirror: optional(flag) };
const SHAPES = {
  gear: { at: optional(point), mesh: optional(object), teeth, scale: optional(positive), hole: optional(positive), rotate: optional(number) },
  disc: { at: point, radius: positive, hole: optional(positive) },
  polygon: { points },
  bar: { from: point, to: point, width: positive },
  rect: { at: point, size, radius: optional(positive) },
  path: { d: text },
};
const MESH = { with: text, angle: number, gap: optional(number) };

/** Checks an object's fields against its rules, adds what is wrong to `problems`, and says whether it is usable. */
function fields(value, rules, where, problems) {
  if (!isObject(value)) {
    problems.push(`${where}: must be an object`);
    return false;
  }
  const before = problems.length;
  for (const key of Object.keys(value)) if (!Object.hasOwn(rules, key)) problems.push(`${where}: unknown field "${key}"`);
  for (const [key, rule] of Object.entries(rules)) {
    if (value[key] === undefined) {
      if (!rule.optional) problems.push(`${where}: "${key}" is missing`);
    } else if (!rule.ok(value[key])) problems.push(`${where}: "${key}" ${rule.says}`);
  }
  return problems.length === before;
}

/** Works out a gear's place, scale and first tooth. Returns a message instead when it can't. */
function placeGear(shape, gears) {
  if (!shape.mesh) {
    if (!shape.at) return 'a gear needs "at" or "mesh"';
    return { at: shape.at, teeth: shape.teeth, scale: shape.scale ?? 1, phase: radians((shape.rotate ?? 0) - 90) };
  }
  for (const key of ['at', 'scale', 'rotate']) if (shape[key] !== undefined) return `"${key}" can't be used with "mesh", which sets it`;
  const partner = gears.get(shape.mesh.with);
  if (!partner) return `"mesh" needs an earlier gear with the id "${shape.mesh.with}"`;
  return { ...meshGear(partner, radians(shape.mesh.angle), shape.teeth, shape.mesh.gap ?? 0), teeth: shape.teeth, scale: partner.scale };
}

function outline(shape, placed) {
  switch (shape.shape) {
    case 'gear': return gear(placed.at, placed.teeth, placed.scale, placed.phase);
    case 'disc': return disc(shape.at, shape.radius);
    case 'polygon': return [shape.points];
    case 'bar': return bar(shape.from, shape.to, shape.width);
    case 'rect': return rect(shape.at, shape.size, shape.radius);
    default: return path(shape.d);
  }
}

/** Removes everything outside the hexagon's centreline: a large square with the hexagon wound the other way. */
const CROP = { contours: [[[-4000, -4000], [4000, -4000], [4000, 4000], [-4000, 4000]], hexagon(0).reverse()], on: false };

const visible = (parts) => coverage([...parts, CROP], 400).some((v) => v > 0);

/** One shape as the parts to draw, in order. */
function shapeParts(shape, where, gears, problems) {
  const kind = isObject(shape) && typeof shape.shape === 'string' && Object.hasOwn(SHAPES, shape.shape) ? SHAPES[shape.shape] : null;
  if (!kind) {
    problems.push(`${where}: "shape" must be one of ${Object.keys(SHAPES).join(', ')}`);
    return [];
  }
  if (!fields(shape, { ...COMMON, ...kind }, where, problems)) return [];
  if (shape.mesh && !fields(shape.mesh, MESH, `${where}.mesh`, problems)) return [];
  const fail = (message) => {
    problems.push(`${where}: ${message}`);
    return [];
  };
  if (shape.shape === 'rect' && shape.radius > Math.min(...shape.size) / 2) return fail('"radius" is more than half the shorter side');
  if (shape.shape === 'disc' && shape.hole >= shape.radius) return fail('"hole" must be smaller than "radius"');
  if (shape.shape === 'bar' && String(shape.from) === String(shape.to)) return fail('"from" and "to" are the same point');
  if (shape.cut && shape.hole) return fail('"hole" can\'t be used with "cut"');
  let placed = null;
  if (shape.shape === 'gear') {
    placed = placeGear(shape, gears);
    if (typeof placed === 'string') return fail(placed);
    if (shape.id && gears.has(shape.id)) return fail(`the id "${shape.id}" is already used`);
    if (shape.id) gears.set(shape.id, placed);
  }
  if (placed && shape.hole >= rootRadius(placed.teeth, placed.scale)) return fail('"hole" leaves only loose teeth; make it smaller than the gear\'s body');
  let contours;
  try {
    contours = outline(shape, placed);
  } catch (e) {
    return fail(e.message);
  }
  if (!visible([{ contours, on: true }])) return fail('lies outside the hexagon, or has no area');
  const parts = [{ contours, on: !shape.cut }];
  if (shape.hole) parts.push({ contours: disc(placed?.at ?? shape.at, shape.hole), on: false });
  // Both bodies come before both holes, so that one side's body can't fill the other side's hole.
  return shape.mirror ? parts.flatMap((p) => [p, { ...p, contours: mirror(p.contours) }]) : parts;
}

/** Centred on the layer's shapes inside the hexagon, cuts not counted, and 0.7 times as long as it is in the gradient's direction. */
function defaultGradient(parts) {
  const drawn = parts.filter((p) => p.on).flatMap((p) => p.contours.flatMap(clipToHexagon));
  const range = (of) => drawn.reduce(([lo, hi], p) => [Math.min(lo, of(p)), Math.max(hi, of(p))], [Infinity, -Infinity]);
  const [x0, x1] = range((p) => p[0]);
  const [y0, y1] = range((p) => p[1]);
  const a = radians(GRADIENT_ANGLE);
  const [from, to] = range((p) => p[0] * Math.cos(a) + p[1] * Math.sin(a));
  return { center: [(x0 + x1) / 2, (y0 + y1) / 2], length: (to - from) * 0.7 };
}

/** Turns the parsed JSON of a mark file into layers to draw, the hexagon outline first. Throws a MarkError. */
export function layoutMark(data) {
  const problems = [];
  if (!fields(data, { name, layers: list }, 'mark', problems)) throw new MarkError(problems);
  const gears = new Map();
  const layers = data.layers.map((layer, i) => {
    const where = `layers[${i}]`;
    if (!fields(layer, { gradient: optional(object), shapes: list }, where, problems)) return null;
    const { gradient } = layer;
    if (gradient) fields(gradient, { center: point, length: gradientLength }, `${where}.gradient`, problems);
    const parts = layer.shapes.flatMap((s, k) => shapeParts(s, `${where}.shapes[${k}]`, gears, problems));
    if (!problems.length && !visible(parts)) problems.push(`${where}: draws nothing, because its cuts and holes remove everything`);
    return problems.length ? null : { gradient: gradient ?? defaultGradient(parts), parts: [...parts, CROP] };
  });
  if (problems.length) throw new MarkError(problems);
  const half = OUTLINE_WIDTH / 2;
  const frame = { gradient: OUTLINE_GRADIENT, parts: [{ contours: [hexagon(half, true)], on: true }, { contours: [hexagon(-half)], on: false }] };
  return { name: data.name, layers: [frame, ...layers] };
}

export function readMark(file) {
  let data;
  try {
    data = JSON.parse(readFileSync(file, 'utf8'));
  } catch (e) {
    throw new MarkError([e.code === 'ENOENT' ? 'file not found' : `can't be read: ${e.message}`]);
  }
  return layoutMark(data);
}
