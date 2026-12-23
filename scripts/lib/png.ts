import { inflateSync } from 'node:zlib';

export type Picture = { width: number; height: number; rgba: Uint8Array };

/** Decodes an 8-bit RGBA PNG without interlacing, the only kind the marks use. */
export function decodePng(file: Buffer): Picture {
  const [width, height] = [file.readUInt32BE(16), file.readUInt32BE(20)];
  if (file[24] !== 8 || file[25] !== 6 || file[28] !== 0) throw new Error('not an 8-bit RGBA PNG without interlacing');
  const data: Buffer[] = [];
  for (let at = 8; at < file.length;) {
    const length = file.readUInt32BE(at);
    if (file.toString('latin1', at + 4, at + 8) === 'IDAT') data.push(file.subarray(at + 8, at + 8 + length));
    at += length + 12;
  }
  const raw = inflateSync(Buffer.concat(data));
  const stride = width * 4;
  const rgba = new Uint8Array(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const left = x >= 4 ? rgba[y * stride + x - 4] : 0;
      const up = y ? rgba[(y - 1) * stride + x] : 0;
      const corner = x >= 4 && y ? rgba[(y - 1) * stride + x - 4] : 0;
      const p = left + up - corner;
      const [pl, pu, pc] = [Math.abs(p - left), Math.abs(p - up), Math.abs(p - corner)];
      const paeth = pl <= pu && pl <= pc ? left : pu <= pc ? up : corner;
      const guess = [0, left, up, (left + up) >> 1, paeth][filter];
      rgba[y * stride + x] = raw[y * (stride + 1) + 1 + x] + guess;
    }
  }
  return { width, height, rgba };
}
