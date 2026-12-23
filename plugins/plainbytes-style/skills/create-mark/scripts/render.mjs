// Draws a laid-out mark as pixels, PNG, ICO and SVG.
import { crc32, deflateSync } from 'node:zlib';
import { CANVAS, GRADIENT_ANGLE, radians } from './geometry.mjs';

/** The style guide's logo-indigo and logo-magenta. The tests compare them with PlainBytes.Ui. */
export const COLOURS = ['#5039f2', '#bd00ad'];
const SAMPLES = 8;
const STOPS = COLOURS.map((hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)));
const DIRECTION = [Math.cos(radians(GRADIENT_ANGLE)), Math.sin(radians(GRADIENT_ANGLE))];

/** How many of each pixel's samples a layer covers. There are `samples` by `samples` of them. */
export function coverage(parts, size, samples = SAMPLES) {
  const n = size * samples;
  const unit = CANVAS / n;
  const out = new Uint8Array(size * size);
  const row = new Uint8Array(n);
  const edges = parts.map((p) => p.contours.flatMap((c) => c.map((a, i) => [a, c[(i + 1) % c.length]])).filter(([a, b]) => a[1] !== b[1]));
  const sample = (x) => Math.min(n, Math.max(0, Math.ceil((x + CANVAS / 2) / unit - 0.5)));
  for (let line = 0; line < n; line++) {
    const y = (line + 0.5) * unit - CANVAS / 2;
    row.fill(0);
    parts.forEach((part, k) => {
      const crossings = [];
      for (const [a, b] of edges[k]) {
        if ((a[1] <= y) !== (b[1] <= y)) crossings.push([a[0] + (y - a[1]) * (b[0] - a[0]) / (b[1] - a[1]), a[1] < b[1] ? 1 : -1]);
      }
      crossings.sort((a, b) => a[0] - b[0]);
      let winding = 0;
      for (let i = 0; i < crossings.length - 1; i++) {
        winding += crossings[i][1];
        if (winding) row.fill(part.on ? 1 : 0, sample(crossings[i][0]), sample(crossings[i + 1][0]));
      }
    });
    const start = Math.floor(line / samples) * size;
    for (let x = 0; x < n; x++) out[start + Math.floor(x / samples)] += row[x];
  }
  return out;
}

/** RGBA pixels. With a background colour ([r, g, b]) the picture is opaque, without one it is transparent. */
export function pixels(mark, size, background) {
  const covers = mark.layers.map((l) => coverage(l.parts, size));
  const out = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const x = (i % size + 0.5) * CANVAS / size - CANVAS / 2;
    const y = (Math.floor(i / size) + 0.5) * CANVAS / size - CANVAS / 2;
    let colour = background ?? [0, 0, 0];
    let alpha = background ? 1 : 0;
    mark.layers.forEach(({ gradient: { center, length } }, k) => {
      const a = covers[k][i] / SAMPLES ** 2;
      if (!a) return;
      const along = 0.5 + ((x - center[0]) * DIRECTION[0] + (y - center[1]) * DIRECTION[1]) / length;
      const t = Math.min(1, Math.max(0, along));
      const total = a + alpha * (1 - a);
      colour = colour.map((under, c) => ((STOPS[0][c] + (STOPS[1][c] - STOPS[0][c]) * t) * a + under * alpha * (1 - a)) / total);
      alpha = total;
    });
    out.set([...colour.map(Math.round), Math.round(alpha * 255)], i * 4);
  }
  return out;
}

function chunk(type, data) {
  const out = Buffer.alloc(data.length + 12);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'latin1');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, data.length + 8)), data.length + 8);
  return out;
}

export function encodePng(rgba, width, height) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 6], 8); // 8 bits per channel, RGBA
  const stride = width * 4;
  const rows = Buffer.alloc((stride + 1) * height); // each row starts with filter type 0
  for (let y = 0; y < height; y++) rows.set(rgba.subarray(y * stride, (y + 1) * stride), y * (stride + 1) + 1);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header), chunk('IDAT', deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
  ]);
}

export const png = (mark, size) => encodePng(pixels(mark, size), size, size);

/** An ICO file that holds one PNG per size. */
export function ico(mark, sizes) {
  const images = sizes.map((s) => png(mark, s));
  const header = Buffer.alloc(6 + 16 * sizes.length);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(sizes.length, 4);
  let offset = header.length;
  images.forEach((image, i) => {
    const at = 6 + 16 * i;
    header.set([sizes[i], sizes[i]], at);
    header.writeUInt16LE(1, at + 4);
    header.writeUInt16LE(32, at + 6);
    header.writeUInt32LE(image.length, at + 8);
    header.writeUInt32LE(offset, at + 12);
    offset += image.length;
  });
  return Buffer.concat([header, ...images]);
}

const round = (v) => String(+v.toFixed(2) || 0);
const pathData = (contours) => contours.map((c) => `M${c.map((p) => p.map(round).join(' ')).join('L')}Z`).join('');

export function svg(mark) {
  const half = CANVAS / 2;
  const box = `x="${-half}" y="${-half}" width="${CANVAS}" height="${CANVAS}"`;
  const lines = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-half} ${-half} ${CANVAS} ${CANVAS}">`];
  mark.layers.forEach(({ gradient: { center, length }, parts }, i) => {
    const id = `${mark.name}-${i}`;
    const end = (t) => center.map((c, k) => round(c + DIRECTION[k] * length * t));
    const [[x1, y1], [x2, y2]] = [end(-0.5), end(0.5)];
    lines.push(
      `<linearGradient id="${id}-fill" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${COLOURS[0]}"/><stop offset="1" stop-color="${COLOURS[1]}"/></linearGradient>`,
      `<mask id="${id}-shape" maskUnits="userSpaceOnUse" ${box}>`,
      ...parts.map((p) => `<path fill="${p.on ? '#fff' : '#000'}" d="${pathData(p.contours)}"/>`),
      '</mask>',
      `<rect ${box} fill="url(#${id}-fill)" mask="url(#${id}-shape)"/>`,
    );
  });
  return `${[...lines, '</svg>'].join('\n')}\n`;
}
