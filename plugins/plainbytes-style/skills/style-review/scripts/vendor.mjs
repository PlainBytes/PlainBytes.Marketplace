#!/usr/bin/env node
// Copies the PlainBytes style files from the @plainbytes/ui package into a project and records what was copied, so drift can be checked.
//
//   node vendor.mjs --target <web|blazor|assets> --dest <dir> [--force]
//   node vendor.mjs --check --dest <dir>
//
// ui.mjs finds the package, starting from --dest. --check compares the copies with the latest version on npm.
//
// Node built-ins only: this runs from any harness's plugin cache.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { PACKAGE, compareVersions, findInstalled, latestVersion, resolveUi } from './ui.mjs';

const LOCK = '.plainbytes-style.json';

// target → { name in dest: path in the package }
const STYLES = { 'tokens.css': 'dist/tokens.css', 'components.css': 'dist/components.css' };
const TARGETS = {
  web: STYLES,
  blazor: STYLES,
  assets: { 'plain-bytes-logo.png': 'assets/logos/plain-bytes-logo.png', 'favicon.png': 'assets/logos/favicon.png' },
};

// Earlier versions copied this file. Avalonia apps now get the style from NuGet, so a copy is never up to date.
const AVALONIA_FILE = 'tokens.avalonia.axaml';
const AVALONIA_INSTALL = 'dotnet add package PlainBytes.Ui.Avalonia';

function args(argv) {
  const out = { check: false, force: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--check') out.check = true;
    else if (a === '--force') out.force = true;
    else if (a === '--target' || a === '--dest') out[a.slice(2)] = argv[++i];
    else throw new Error(`Unknown argument ${a}`);
  }
  return out;
}

const sha = (content) => createHash('sha256').update(content).digest('hex');
const fileSha = (path) => sha(readFileSync(path));

function readLock(dest) {
  const path = join(dest, LOCK);
  if (!existsSync(path)) return null;
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (e) {
    throw new Error(`Could not read ${path}: ${e.message}`);
  }
}

/** Whether the files came from the plugin itself, whose version numbers say nothing about the package's. */
const isOld = (lock) => lock.package !== PACKAGE;

const avaloniaRemoved = (dest, name) => name === AVALONIA_FILE && !existsSync(join(dest, name));

/** Status of each vendored file: ok | outdated | modified | missing. A deleted Avalonia copy is left out. */
function status(dest, lock, outdated) {
  return Object.keys(lock.files).filter((name) => !avaloniaRemoved(dest, name)).sort().map((name) => {
    const path = join(dest, name);
    if (!existsSync(path)) return [name, 'missing'];
    if (fileSha(path) !== lock.files[name]) return [name, 'modified'];
    return [name, outdated || name === AVALONIA_FILE ? 'outdated' : 'ok'];
  });
}

/** What to do before refreshing the files, when the project's own copy of the package would not give the latest. */
function installedAdvice(dest, latest) {
  try {
    const installed = findInstalled(dest);
    if (!installed || compareVersions(installed.version, latest) >= 0) return null;
    return `The project installs ${PACKAGE} ${installed.version}. Update it to ${latest} first, then re-run vendor.mjs.`;
  } catch (e) {
    return e.message;
  }
}

function check(dest) {
  const lock = readLock(dest);
  if (!lock) throw new Error(`${dest}: no ${LOCK}; run vendor.mjs --target <target> --dest ${dest} first`);
  const old = isOld(lock);
  let latest;
  let problem;
  if (Object.keys(lock.files).some((name) => name !== AVALONIA_FILE)) {
    try {
      latest = latestVersion();
    } catch (e) {
      problem = e.message;
    }
  }
  const behind = Boolean(latest) && (old || compareVersions(lock.version, latest) < 0);
  const rows = status(dest, lock, old || behind);
  for (const [name, state] of rows) console.log(`${state} ${name}`);
  if (problem) console.log(`Could not check for a newer version of ${PACKAGE}, so a newer one may exist.\n${problem}`);
  if (behind) {
    console.log(`Vendored from ${old ? 'plainbytes-style' : PACKAGE} ${lock.version}; the latest ${PACKAGE} is ${latest}.`);
    const advice = installedAdvice(dest, latest);
    if (advice) console.log(advice);
  } else if (problem && old) {
    console.log(`Vendored from plainbytes-style ${lock.version}; the files now come from ${PACKAGE}.`);
  }
  const avalonia = rows.find(([name]) => name === AVALONIA_FILE);
  if (avalonia) {
    const others = Object.keys(lock.files).some((name) => name !== AVALONIA_FILE);
    console.log(`Avalonia apps now use the NuGet package PlainBytes.Ui.Avalonia. Install it with: ${AVALONIA_INSTALL}`);
    if (avalonia[1] === 'modified') console.log(`Move your own changes out of ${AVALONIA_FILE} first.`);
    console.log(`Then delete ${AVALONIA_FILE}${others ? '' : ` and ${LOCK}`} from ${dest}.`);
  } else if (!rows.length) {
    console.log(`No vendored files are left in ${dest}. Delete ${LOCK}.`);
  }
  if (rows.some(([, state]) => state !== 'ok')) process.exitCode = 1;
}

/** The content of each file, read before anything is written so a missing one changes nothing. */
function readPackageFiles(ui, files) {
  return Object.entries(files).map(([name, source]) => {
    try {
      return [name, readFileSync(join(ui.folder, source))];
    } catch (e) {
      throw new Error(`${PACKAGE} ${ui.version} has no readable ${source}, so nothing was copied.\n${e.message}`);
    }
  });
}

function vendor(target, dest, force) {
  if (!TARGETS[target]) throw new Error(`Unknown target ${target}. Valid targets: ${Object.keys(TARGETS).join(', ')}`);
  const previous = readLock(dest);
  const ui = resolveUi(dest);
  const old = previous !== null && isOld(previous);
  if (previous && !old && ui.source === 'cache' && compareVersions(ui.version, previous.version) < 0) {
    throw new Error(`The files in ${dest} are from ${PACKAGE} ${previous.version}, which is newer than the cached ${ui.version}, so nothing was copied. Run this again when npm can be reached.`);
  }
  const lock = previous ?? { targets: [], files: {} };
  // A version change refreshes every target already in this folder, so the lock's version stays true for all files.
  const refresh = old || lock.version !== ui.version;
  const targets = [...new Set([target, ...(refresh ? lock.targets.filter((t) => TARGETS[t]) : [])])].sort();
  const contents = readPackageFiles(ui, Object.assign({}, ...targets.map((t) => TARGETS[t])));
  const conflicts = contents.map(([name]) => name).filter((name) => {
    const path = join(dest, name);
    return existsSync(path) && fileSha(path) !== lock.files[name];
  });
  if (conflicts.length && !force) {
    throw new Error(`These files in ${dest} were changed by hand or were not vendored, so they were left alone:\n` +
      conflicts.map((c) => `  ${c}`).join('\n') +
      '\nMove the project-specific parts into another file, or re-run with --force to overwrite.');
  }
  mkdirSync(dest, { recursive: true });
  const files = { ...lock.files };
  for (const [name, content] of contents) {
    writeFileSync(join(dest, name), content);
    files[name] = sha(content);
    console.log(`vendored ${name}`);
  }
  let allTargets = [...new Set([...lock.targets, target])].sort();
  if (!existsSync(join(dest, AVALONIA_FILE))) {
    delete files[AVALONIA_FILE];
    allTargets = allTargets.filter((t) => t !== 'avalonia');
  }
  const sorted = Object.fromEntries(Object.entries(files).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync(join(dest, LOCK), `${JSON.stringify({ package: PACKAGE, version: ui.version, targets: allTargets, files: sorted }, null, 2)}\n`);
  console.log(`From ${PACKAGE} ${ui.version} (${ui.source}).`);
}

function main(opts) {
  if (!opts.check && opts.target === 'avalonia') {
    throw new Error(`Nothing to copy: Avalonia apps use the NuGet package PlainBytes.Ui.Avalonia. Install it with: ${AVALONIA_INSTALL}`);
  }
  if (!opts.dest) throw new Error('Missing --dest <dir>');
  const dest = resolve(opts.dest);
  if (opts.check) check(dest);
  else if (!opts.target) throw new Error(`Missing --target. Valid targets: ${Object.keys(TARGETS).join(', ')}`);
  else vendor(opts.target, dest, opts.force);
}

try {
  main(args(process.argv.slice(2)));
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
