// Checks, previews and builds PlainBytes marks.
// Usage: node mark.mjs check <mark file>...
//        node mark.mjs preview <mark file>... --out <sheet.png>
//        node mark.mjs build <mark file> --out <folder> [--force]
// Node built-ins only. The file format is described in ../references/mark-file.md.
import { closeSync, constants, existsSync, ftruncateSync, mkdirSync, openSync, readFileSync, writeFileSync, writeSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { parseArgs } from 'node:util';
import { clearance, inspect } from './inspect.mjs';
import { MarkError, readMark } from './mark-file.mjs';
import { isSheet, previewSheet } from './preview.mjs';
import { ico, png, svg } from './render.mjs';

const USAGE = `Usage: node mark.mjs check <mark file>...
       node mark.mjs preview <mark file>... --out <sheet.png>
       node mark.mjs build <mark file> --out <folder> [--force]`;

/** Reads every file, prints all problems and warnings, and returns null when any file can't be drawn. */
function load(files) {
  const marks = [];
  let failed = false;
  for (const file of files) {
    try {
      const mark = readMark(file);
      marks.push(mark);
      const warnings = inspect(mark);
      for (const w of warnings) console.log(`warning: ${file}: ${w}`);
      if (!warnings.length) console.log(`ok: ${file}`);
      const closest = clearance(mark);
      if (closest) console.log(`space: ${file}: the glyph is closest to the outline at [${closest.at.join(', ')}], ${closest.distance} units away`);
    } catch (e) {
      if (!(e instanceof MarkError)) throw e;
      failed = true;
      for (const p of e.problems) console.error(`error: ${file}: ${p}`);
    }
  }
  return failed ? null : marks;
}

function build(mark, folder, force) {
  const files = [
    [`${mark.name}.svg`, Buffer.from(svg(mark))],
    [`${mark.name}.png`, png(mark, 1024)],
    [`${mark.name}-128.png`, png(mark, 128)],
    ['favicon.png', png(mark, 64)],
    ['favicon.ico', ico(mark, [16, 32, 48])],
  ];
  const differs = files.filter(([name, data]) => existsSync(join(folder, name)) && !readFileSync(join(folder, name)).equals(data));
  if (differs.length && !force) {
    for (const [name] of differs) console.error(`error: ${join(folder, name)} already exists and is different`);
    console.error('Nothing was written. Use another folder, or --force to replace them.');
    return 1;
  }
  mkdirSync(folder, { recursive: true });
  for (const [name, data] of files) {
    writeFileSync(join(folder, name), data);
    console.log(`wrote: ${join(folder, name)}`);
  }
  return 0;
}

/** Writes the sheet. It replaces an older sheet, but never another file. */
function preview(marks, out) {
  if (!out.toLowerCase().endsWith('.png')) {
    console.error(`error: ${out}: the sheet's name must end in .png`);
    return 1;
  }
  const sheet = previewSheet(marks);
  mkdirSync(dirname(out), { recursive: true });
  // One open file for the check and the write, so that no other file can take its place in between.
  const file = openSync(out, constants.O_RDWR | constants.O_CREAT);
  try {
    const old = readFileSync(file);
    if (old.length && !isSheet(old)) {
      console.error(`error: ${out} already exists and is not a preview sheet. Use another name.`);
      return 1;
    }
    ftruncateSync(file);
    for (let done = 0; done < sheet.length;) done += writeSync(file, sheet, done, sheet.length - done, done);
  } finally {
    closeSync(file);
  }
  console.log(`wrote: ${out}`);
  console.log(`columns, left to right: ${marks.map((m) => m.name).join(', ')}`);
  console.log('rows: light surface, dark surface. Each mark is drawn at 320, 64, 32 and 16px, then 32 and 16px enlarged three times.');
  return 0;
}

function main() {
  let args;
  try {
    args = parseArgs({ allowPositionals: true, options: { out: { type: 'string' }, force: { type: 'boolean' } } });
  } catch (e) {
    console.error(`${e.message}\n${USAGE}`);
    return 2;
  }
  const { values: { out, force }, positionals: [command, ...files] } = args;
  const valid = files.length > 0 && (command === 'check' ? !out && !force : command === 'preview' ? out && !force : command === 'build' && out && files.length === 1);
  if (!valid) {
    console.error(USAGE);
    return 2;
  }
  const marks = load(files);
  if (!marks) return 1;
  if (command === 'check') return 0;
  try {
    return command === 'build' ? build(marks[0], out, force) : preview(marks, out);
  } catch (e) {
    if (!e.syscall) throw e;
    console.error(`error: can't write to ${out}: ${e.message}`);
    return 1;
  }
}

process.exitCode = main();
