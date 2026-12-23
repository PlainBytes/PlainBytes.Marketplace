// Draws one sheet that compares marks: a column each, on the light and dark surface, at large and small sizes.
import { encodePng, pixels } from './render.mjs';

/** The style guide's `surface` in both themes. The tests compare them with PlainBytes.Ui. */
export const SURFACES = ['#ffffff', '#18181b'];
const COLUMN = 340;
const ROW = 460;
/** Size, left, top and enlargement of each picture in a cell. */
const PICTURES = [[320, 10, 10, 1], [64, 14, 356, 1], [32, 90, 372, 1], [16, 134, 380, 1], [32, 164, 340, 3], [16, 272, 364, 3]];

/** Whether a file is a sheet drawn by this script, going by its size. */
export function isSheet(file) {
  return file.length > 24 && file.toString('latin1', 12, 16) === 'IHDR'
    && file.readUInt32BE(16) % COLUMN === 0 && file.readUInt32BE(20) === ROW * SURFACES.length;
}

export function previewSheet(marks) {
  const width = COLUMN * marks.length;
  const height = ROW * SURFACES.length;
  const sheet = new Uint8Array(width * height * 4);
  SURFACES.forEach((hex, r) => {
    const surface = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    for (let i = r * ROW * width; i < (r + 1) * ROW * width; i++) sheet.set([...surface, 255], i * 4);
    marks.forEach((mark, c) => {
      const drawn = new Map(PICTURES.map(([size]) => [size, null]));
      for (const size of drawn.keys()) drawn.set(size, pixels(mark, size, surface));
      for (const [size, left, top, zoom] of PICTURES) {
        const picture = drawn.get(size);
        for (let y = 0; y < size * zoom; y++) {
          for (let x = 0; x < size * zoom; x++) {
            const from = (Math.floor(y / zoom) * size + Math.floor(x / zoom)) * 4;
            sheet.set(picture.subarray(from, from + 4), ((r * ROW + top + y) * width + c * COLUMN + left + x) * 4);
          }
        }
      }
    });
  });
  return encodePng(sheet, width, height);
}
