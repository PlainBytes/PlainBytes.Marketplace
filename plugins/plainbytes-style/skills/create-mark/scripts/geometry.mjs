// Turns shapes into outlines. Units are those of an 800-wide canvas, origin at the centre, y pointing down.
// An outline is a list of contours, and a contour is a list of [x, y] points. Fills use the nonzero rule.

export const CANVAS = 800;
export const HEXAGON = [[0, -300], [255, -150], [255, 150], [0, 300], [-255, 150], [-255, -150]];
export const OUTLINE_WIDTH = 16;
/** Direction of every gradient, in degrees clockwise from the right. */
export const GRADIENT_ANGLE = 58.4;
/** Gear teeth at scale 1, measured from the System.Extensions mark. */
const TOOTH = { pitchRadius: 150.5 / 12, depth: 12.5, tip: 32, root: 42 };
const TOLERANCE = 0.01;
const TAU = 2 * Math.PI;

export const radians = (degrees) => degrees * Math.PI / 180;

/** Points along an ellipse arc, dense enough that the straight pieces stay within TOLERANCE of the curve. */
function arc(cx, cy, rx, ry, from, to, rotation = 0) {
  const r = Math.max(rx, ry);
  const step = 2 * Math.acos(1 - Math.min(TOLERANCE / r, 1));
  const n = Math.max(1, Math.ceil(Math.abs(to - from) / step));
  const [c, s] = [Math.cos(rotation), Math.sin(rotation)];
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = from + (to - from) * i / n;
    const [x, y] = [rx * Math.cos(t), ry * Math.sin(t)];
    return [cx + x * c - y * s, cy + x * s + y * c];
  });
}

export const disc = ([x, y], radius) => [arc(x, y, radius, radius, 0, TAU)];

export function rect([x, y], [w, h], radius = 0) {
  const [l, r, t, b] = [x - w / 2, x + w / 2, y - h / 2, y + h / 2];
  if (!radius) return [[[l, t], [r, t], [r, b], [l, b]]];
  const corner = (cx, cy, quarter) => arc(cx, cy, radius, radius, quarter * Math.PI / 2, (quarter + 1) * Math.PI / 2);
  return [[...corner(r - radius, b - radius, 0), ...corner(l + radius, b - radius, 1), ...corner(l + radius, t + radius, 2), ...corner(r - radius, t + radius, 3)]];
}

export function bar([x0, y0], [x1, y1], width) {
  const d = Math.hypot(x1 - x0, y1 - y0);
  const [nx, ny] = [-(y1 - y0) / d * width / 2, (x1 - x0) / d * width / 2];
  return [[[x0 - nx, y0 - ny], [x1 - nx, y1 - ny], [x1 + nx, y1 + ny], [x0 + nx, y0 + ny]]];
}

export const pitchRadius = (teeth, scale) => teeth * TOOTH.pitchRadius * scale;
/** Radius of the body between the teeth. */
export const rootRadius = (teeth, scale) => pitchRadius(teeth, scale) - TOOTH.depth * scale;

/** `phase` is the direction of the first tooth in radians. */
export function gear([x, y], teeth, scale, phase) {
  const pitch = pitchRadius(teeth, scale);
  const tip = pitch + TOOTH.depth * scale;
  const root = rootRadius(teeth, scale);
  const halfTip = Math.asin(TOOTH.tip / 2 * scale / tip);
  const halfRoot = Math.asin(TOOTH.root / 2 * scale / root);
  const step = TAU / teeth;
  const points = [];
  for (let i = 0; i < teeth; i++) {
    const a = phase + i * step;
    points.push(...arc(x, y, tip, tip, a - halfTip, a + halfTip), ...arc(x, y, root, root, a + halfRoot, a + step - halfRoot));
  }
  return [points];
}

/**
 * Places a gear so that its teeth fit between those of `partner`, in the direction `angle` (radians).
 * Turning passes between gears in reverse and in proportion to their teeth, so the partner's nearest tooth
 * decides where this gear's gap goes.
 */
export function meshGear(partner, angle, teeth, gap) {
  const distance = pitchRadius(partner.teeth + teeth, partner.scale) + gap;
  const step = TAU / partner.teeth;
  const nearest = partner.phase + Math.round((angle - partner.phase) / step) * step - angle;
  return {
    at: [partner.at[0] + distance * Math.cos(angle), partner.at[1] + distance * Math.sin(angle)],
    phase: angle + Math.PI - nearest * partner.teeth / teeth + Math.PI / teeth,
  };
}

/** Largest coordinate or size a mark may use. */
export const LIMIT = 2000;
const ARGUMENTS = { M: 2, L: 2, H: 1, V: 1, C: 6, Q: 4, A: 7, Z: 0 };

/** Reads SVG path data with absolute M L H V C Q A Z commands. Throws on anything else. */
export function path(data) {
  const tokens = data.match(/[a-zA-Z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?|[^\s,]/gi) ?? [];
  const contours = [];
  let points = null;
  let at = [0, 0];
  let command = '';
  for (let i = 0; i < tokens.length;) {
    if (/^[a-z]$/i.test(tokens[i])) {
      command = tokens[i++];
      if (!(command in ARGUMENTS)) throw new Error(`path command ${command} is not supported; use absolute M L H V C Q A Z`);
    } else if (!command || command === 'Z') throw new Error(`path has an unexpected "${tokens[i]}"`);
    const v = tokens.slice(i, i + ARGUMENTS[command]).map(Number);
    if (v.length < ARGUMENTS[command] || v.some((n) => !Number.isFinite(n))) throw new Error(`path command ${command} needs ${ARGUMENTS[command]} numbers`);
    if (v.some((n) => Math.abs(n) > LIMIT)) throw new Error(`path has a number beyond ${LIMIT}`);
    if (command === 'A' && ![v[3], v[4]].every((f) => f === 0 || f === 1)) throw new Error('path command A needs 0 or 1 for its two flags');
    i += v.length;
    if (command === 'M') {
      at = v;
      points = [at];
      contours.push(points);
      command = 'L';
      continue;
    }
    if (!points) throw new Error('path must start with M');
    if (command === 'Z') {
      at = points[0];
      // A command other than M after Z starts a new contour here.
      points = [at];
      contours.push(points);
      continue;
    }
    if (command === 'L') points.push(v);
    else if (command === 'H') points.push([v[0], at[1]]);
    else if (command === 'V') points.push([at[0], v[0]]);
    else if (command === 'A') points.push(...svgArc(at, v));
    else points.push(...bezier([at, ...pairs(v)]));
    at = points[points.length - 1];
  }
  return contours.filter((c) => c.length > 2);
}

const pairs = (v) => Array.from({ length: v.length / 2 }, (_, i) => [v[2 * i], v[2 * i + 1]]);

function bezier(control) {
  let length = 0;
  for (let i = 1; i < control.length; i++) length += Math.hypot(control[i][0] - control[i - 1][0], control[i][1] - control[i - 1][1]);
  const n = Math.min(512, Math.max(8, Math.ceil(length / 2)));
  return Array.from({ length: n }, (_, i) => {
    let p = control;
    const t = (i + 1) / n;
    while (p.length > 1) p = p.slice(1).map((q, k) => [p[k][0] + (q[0] - p[k][0]) * t, p[k][1] + (q[1] - p[k][1]) * t]);
    return p[0];
  });
}

/** An SVG arc command, by the conversion in the SVG specification (implementation notes, B.2.4). */
function svgArc([x0, y0], [rxIn, ryIn, degrees, large, sweep, x1, y1]) {
  if (!rxIn || !ryIn) return [[x1, y1]];
  if (x0 === x1 && y0 === y1) return [];
  const phi = radians(degrees);
  const [c, s] = [Math.cos(phi), Math.sin(phi)];
  const [dx, dy] = [(x0 - x1) / 2, (y0 - y1) / 2];
  const [x, y] = [c * dx + s * dy, -s * dx + c * dy];
  let [rx, ry] = [Math.abs(rxIn), Math.abs(ryIn)];
  const grow = Math.sqrt((x / rx) ** 2 + (y / ry) ** 2);
  if (grow > 1) [rx, ry] = [rx * grow, ry * grow];
  const den = (rx * y) ** 2 + (ry * x) ** 2;
  const k = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, ((rx * ry) ** 2 - den) / den));
  const [ux, uy] = [k * rx * y / ry, -k * ry * x / rx];
  const from = Math.atan2((y - uy) / ry, (x - ux) / rx);
  let to = Math.atan2((-y - uy) / ry, (-x - ux) / rx);
  if (sweep && to < from) to += TAU;
  if (!sweep && to > from) to -= TAU;
  const points = arc(c * ux - s * uy + (x0 + x1) / 2, s * ux + c * uy + (y0 + y1) / 2, rx, ry, from, to, phi).slice(1);
  points[points.length - 1] = [x1, y1];
  return points;
}

export const mirror = (contours) => contours.map((c) => c.map(([x, y]) => [-x, y]));

/** The hexagon moved outwards by `d` (inwards when negative), with round or sharp corners. */
export function hexagon(d, round = false) {
  return HEXAGON.flatMap((p, i) => {
    const normal = (a, b) => Math.atan2(a[0] - b[0], b[1] - a[1]);
    const from = normal(HEXAGON[(i + 5) % 6], p);
    let to = normal(p, HEXAGON[(i + 1) % 6]);
    if (to < from) to += TAU;
    if (round) return arc(p[0], p[1], d, d, from, to);
    const reach = d / Math.cos((to - from) / 2);
    return [[p[0] + reach * Math.cos((from + to) / 2), p[1] + reach * Math.sin((from + to) / 2)]];
  });
}

/** The part of a contour inside the hexagon's centreline. */
export function clipToHexagon(contour) {
  let points = contour;
  for (let i = 0; i < 6 && points.length; i++) {
    const [a, b] = [HEXAGON[i], HEXAGON[(i + 1) % 6]];
    const side = ([x, y]) => (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
    points = points.flatMap((p, k) => {
      const q = points[(k + 1) % points.length];
      const [sp, sq] = [side(p), side(q)];
      const kept = sp >= 0 ? [p] : [];
      if ((sp > 0 && sq < 0) || (sp < 0 && sq > 0)) {
        const t = sp / (sp - sq);
        kept.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
      }
      return kept;
    });
  }
  return points;
}
