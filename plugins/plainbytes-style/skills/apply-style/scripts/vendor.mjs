#!/usr/bin/env node
// Copies the PlainBytes style files into a project and records what was copied, so drift can be checked.
//
//   node vendor.mjs --target <web|blazor|assets> --dest <dir> [--force]
//   node vendor.mjs --check --dest <dir>
//
// Node built-ins only: this runs from any harness's plugin cache.
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const pluginDir = resolve(here, '../../..');
const styleDir = join(pluginDir, 'style');
const LOCK = '.plainbytes-style.json';

// target → { name in dest: path under style/ }
const TARGETS = {
  web: { 'tokens.css': 'tokens.css', 'components.css': 'components.css' },
  blazor: { 'tokens.css': 'tokens.css', 'components.css': 'components.css' },
  assets: { 'plain-bytes-logo.png': 'assets/logos/plain-bytes-logo.png', 'favicon.png': 'assets/logos/favicon.png' },
};

// Earlier versions copied this file. Avalonia apps now get the style from NuGet, so a copy is never up to date.
const AVALONIA_FILE = 'tokens.avalonia.axaml';
const AVALONIA_INSTALL = 'dotnet add package PlainBytes.Ui.Avalonia';

function fail(message) {
  console.error(message);
  process.exit(1);
}

function args(argv) {
  const out = { check: false, force: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--check') out.check = true;
    else if (a === '--force') out.force = true;
    else if (a === '--target' || a === '--dest') out[a.slice(2)] = argv[++i];
    else fail(`Unknown argument ${a}`);
  }
  return out;
}

const sha = (path) => createHash('sha256').update(readFileSync(path)).digest('hex');
const version = () => JSON.parse(readFileSync(join(pluginDir, '.claude-plugin/plugin.json'), 'utf8')).version;
const readLock = (dest) => (existsSync(join(dest, LOCK)) ? JSON.parse(readFileSync(join(dest, LOCK), 'utf8')) : null);

const avaloniaRemoved = (dest, name) => name === AVALONIA_FILE && !existsSync(join(dest, name));

/** Status of each vendored file: ok | outdated | modified | missing. A deleted Avalonia copy is left out. */
function status(dest, lock, current) {
  return Object.keys(lock.files).filter((name) => !avaloniaRemoved(dest, name)).sort().map((name) => {
    const path = join(dest, name);
    if (!existsSync(path)) return [name, 'missing'];
    if (sha(path) !== lock.files[name]) return [name, 'modified'];
    if (name === AVALONIA_FILE) return [name, 'outdated'];
    const source = Object.values(TARGETS).map((files) => files[name]).find(Boolean);
    const sourceChanged = source && existsSync(join(styleDir, source)) && sha(join(styleDir, source)) !== lock.files[name];
    if (lock.version !== current || sourceChanged) return [name, 'outdated'];
    return [name, 'ok'];
  });
}

function check(dest) {
  const lock = readLock(dest);
  if (!lock) fail(`${dest}: no ${LOCK}; run vendor.mjs --target <target> --dest ${dest} first`);
  const current = version();
  const rows = status(dest, lock, current);
  for (const [name, state] of rows) console.log(`${state} ${name}`);
  if (lock.version !== current) console.log(`Vendored from plainbytes-style ${lock.version}; the plugin is at ${current}.`);
  const avalonia = rows.find(([name]) => name === AVALONIA_FILE);
  if (avalonia) {
    const others = Object.keys(lock.files).some((name) => name !== AVALONIA_FILE);
    console.log(`Avalonia apps now use the NuGet package PlainBytes.Ui.Avalonia. Install it with: ${AVALONIA_INSTALL}`);
    if (avalonia[1] === 'modified') console.log(`Move your own changes out of ${AVALONIA_FILE} first.`);
    console.log(`Then delete ${AVALONIA_FILE}${others ? '' : ` and ${LOCK}`} from ${dest}.`);
  } else if (!rows.length) {
    console.log(`No vendored files are left in ${dest}. Delete ${LOCK}.`);
  }
  if (rows.some(([, state]) => state !== 'ok')) process.exit(1);
}

function vendor(target, dest, force) {
  if (!TARGETS[target]) fail(`Unknown target ${target}. Valid targets: ${Object.keys(TARGETS).join(', ')}`);
  const current = version();
  const lock = readLock(dest) ?? { version: current, targets: [], files: {} };
  // A version change refreshes every target already in this folder, so the lock's version stays true for all files.
  const targets = [...new Set([target, ...(lock.version === current ? [] : lock.targets.filter((t) => TARGETS[t]))])].sort();
  const files = Object.assign({}, ...targets.map((t) => TARGETS[t] ?? {}));
  const conflicts = Object.keys(files).filter((name) => {
    const path = join(dest, name);
    return existsSync(path) && sha(path) !== lock.files[name];
  });
  if (conflicts.length && !force) {
    fail(`These files in ${dest} were changed by hand or were not vendored, so they were left alone:\n` +
      conflicts.map((c) => `  ${c}`).join('\n') +
      '\nMove the project-specific parts into another file, or re-run with --force to overwrite.');
  }
  mkdirSync(dest, { recursive: true });
  for (const [name, source] of Object.entries(files)) {
    copyFileSync(join(styleDir, source), join(dest, name));
    lock.files[name] = sha(join(dest, name));
    console.log(`vendored ${name}`);
  }
  lock.version = current;
  lock.targets = [...new Set([...lock.targets, target])].sort();
  if (!existsSync(join(dest, AVALONIA_FILE))) {
    delete lock.files[AVALONIA_FILE];
    lock.targets = lock.targets.filter((t) => t !== 'avalonia');
  }
  lock.files = Object.fromEntries(Object.entries(lock.files).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync(join(dest, LOCK), `${JSON.stringify(lock, null, 2)}\n`);
}

const opts = args(process.argv.slice(2));
if (!opts.check && opts.target === 'avalonia') {
  fail(`Nothing to copy: Avalonia apps use the NuGet package PlainBytes.Ui.Avalonia. Install it with: ${AVALONIA_INSTALL}`);
}
if (!opts.dest) fail('Missing --dest <dir>');
const dest = resolve(opts.dest);
if (opts.check) check(dest);
else if (!opts.target) fail(`Missing --target. Valid targets: ${Object.keys(TARGETS).join(', ')}`);
else vendor(opts.target, dest, opts.force);
