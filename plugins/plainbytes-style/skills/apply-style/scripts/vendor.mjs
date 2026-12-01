#!/usr/bin/env node
// Copies the PlainBytes style files into a project and records what was copied, so drift can be checked.
//
//   node vendor.mjs --target <web|blazor|avalonia|assets> --dest <dir> [--force]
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
  avalonia: { 'tokens.avalonia.axaml': 'tokens.avalonia.axaml' },
  assets: { 'plain-bytes-logo.png': 'assets/logos/plain-bytes-logo.png', 'favicon.png': 'assets/logos/favicon.png' },
};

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

/** Status of each vendored file: ok | outdated | modified | missing. */
function status(dest, lock, current) {
  return Object.keys(lock.files).sort().map((name) => {
    const path = join(dest, name);
    if (!existsSync(path)) return [name, 'missing'];
    if (sha(path) !== lock.files[name]) return [name, 'modified'];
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
  lock.files = Object.fromEntries(Object.entries(lock.files).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync(join(dest, LOCK), `${JSON.stringify(lock, null, 2)}\n`);
}

const opts = args(process.argv.slice(2));
if (!opts.dest) fail('Missing --dest <dir>');
const dest = resolve(opts.dest);
if (opts.check) check(dest);
else if (!opts.target) fail(`Missing --target. Valid targets: ${Object.keys(TARGETS).join(', ')}`);
else vendor(opts.target, dest, opts.force);
