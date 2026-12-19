#!/usr/bin/env node
// Finds the @plainbytes/ui package: the copy installed in the project, else the latest from npm, else the newest cached.
//
//   node ui.mjs [--project <dir>] [--latest]
//
// Prints {"version","folder","source"} as one JSON line. Notes go to stderr. The source is:
//   installed  the project's own copy
//   npm        the latest version according to npm, downloaded now or by an earlier run
//   cache      the newest version downloaded earlier, because npm could not be used
//
// --latest adds "latest", the latest version according to npm, or null when npm could not be used.
//
// Node built-ins only: this runs from any harness's plugin cache.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, statSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const PACKAGE = '@plainbytes/ui';
const CACHE_VARIABLE = 'PLAINBYTES_STYLE_CACHE';
const WORK_PREFIX = '.plainbytes-style-tmp-';
const WORK_MAX_AGE = 60 * 60 * 1000;
const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/;
// Explicit, so a user's npm config can't hide errors or change what is printed and where files go.
const NPM_FLAGS = '--fetch-retries=0 --fetch-timeout=20000 --loglevel=error --json=false --update-notifier=false';

/** npm is missing, unreachable or refused the request, so a cached version may stand in. */
export class NpmError extends Error {}

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''));

/** Deletes a temporary folder. A failure is only a note, so it never replaces the result or the error. */
function remove(dir) {
  try {
    rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
  } catch (e) {
    console.error(`Could not delete the temporary folder ${dir}: ${e.message}`);
  }
}

/** Orders two versions by semver, for use in sort. */
export function compareVersions(a, b) {
  for (const version of [a, b]) if (!SEMVER.test(version)) throw new Error(`${version} is not a version number of ${PACKAGE}.`);
  const [, ...left] = SEMVER.exec(a);
  const [, ...right] = SEMVER.exec(b);
  for (let i = 0; i < 3; i++) if (left[i] !== right[i]) return Number(left[i]) - Number(right[i]);
  if (left[3] === right[3]) return 0;
  if (!left[3] || !right[3]) return left[3] ? -1 : 1;
  const x = left[3].split('.');
  const y = right[3].split('.');
  for (let i = 0; i < Math.min(x.length, y.length); i++) {
    if (x[i] === y[i]) continue;
    const [xNumber, yNumber] = [/^\d+$/.test(x[i]), /^\d+$/.test(y[i])];
    if (xNumber && yNumber) return Number(x[i]) - Number(y[i]);
    if (xNumber !== yNumber) return xNumber ? -1 : 1;
    return x[i] < y[i] ? -1 : 1;
  }
  return x.length - y.length;
}

/** `path` with links resolved, also when its last folders don't exist yet. */
function realPath(path) {
  try {
    return realpathSync(path);
  } catch (e) {
    if (dirname(path) === path) throw e;
    return join(realPath(dirname(path)), basename(path));
  }
}

/** The folders from `start` up to the repository root, or the file system root outside a repository. */
function projectFolders(start) {
  const folders = [];
  for (let dir = realPath(resolve(start)); ; dir = dirname(dir)) {
    folders.push(dir);
    if (existsSync(join(dir, '.git')) || dirname(dir) === dir) return folders;
  }
}

function declaresPackage(manifest) {
  if (!existsSync(manifest)) return false;
  let json;
  try {
    json = readJson(manifest);
  } catch (e) {
    throw new Error(`Could not read ${manifest}: ${e.message}`);
  }
  return ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies'].some((key) => json?.[key]?.[PACKAGE]);
}

/** The project's own copy, or null when the project doesn't use the package. */
export function findInstalled(project) {
  const folders = projectFolders(project);
  const folder = folders.map((dir) => join(dir, 'node_modules', PACKAGE)).find((dir) => existsSync(dir));
  if (folder) {
    if (!existsSync(join(folder, 'package.json')) || !existsSync(join(folder, 'dist/tokens.css'))) {
      throw new Error(`${folder} is incomplete: it has no package.json or no dist/tokens.css. Reinstall the project's dependencies, then run this again.`);
    }
    return { version: readJson(join(folder, 'package.json')).version, folder, source: 'installed' };
  }
  const manifest = folders.map((dir) => join(dir, 'package.json')).find(declaresPackage);
  if (manifest) {
    throw new Error(`${manifest} declares ${PACKAGE}, but it is not in node_modules. Install the project's dependencies first, then run this again.\n` +
      'Yarn Plug\'n\'Play is not supported, because it has no node_modules: set "nodeLinker: node-modules" in .yarnrc.yml and install again.');
  }
  return null;
}

function cacheRoot() {
  const { env, platform } = process;
  if (env[CACHE_VARIABLE]) return resolve(env[CACHE_VARIABLE]);
  if (platform === 'win32') return join(env.LOCALAPPDATA || join(homedir(), 'AppData/Local'), 'plainbytes-style');
  if (platform === 'darwin') return join(homedir(), 'Library/Caches/plainbytes-style');
  return join(env.XDG_CACHE_HOME || join(homedir(), '.cache'), 'plainbytes-style');
}

/** Whether `folder` holds this exact version of the package, with its styles. */
function isComplete(folder, version) {
  try {
    const { name, version: found } = readJson(join(folder, 'package.json'));
    return name === PACKAGE && found === version && existsSync(join(folder, 'dist/tokens.css'));
  } catch {
    return false;
  }
}

function newestCached() {
  const root = cacheRoot();
  let names;
  try {
    names = readdirSync(root);
  } catch (e) {
    if (e.code === 'ENOENT') return null;
    throw new Error(`Could not read the cache folder ${root}: ${e.message}\nSet ${CACHE_VARIABLE} to a folder that is readable and writable.`);
  }
  const version = names
    .filter((name) => SEMVER.test(name) && isComplete(join(root, name), name))
    .sort(compareVersions)
    .at(-1);
  return version ? { version, folder: join(root, version), source: 'cache' } : null;
}

/** npm's own error lines, without the pointer to a log that is deleted with the temporary cache. */
function npmReason(stderr) {
  const lines = stderr.split(/\r?\n/).filter((line) => line.trim() && !/complete log of this run|[\\/]_logs[\\/]/.test(line));
  return lines.join('\n');
}

/** Runs npm in `cwd`, a temporary folder. `command` may hold only constants and a version that matched SEMVER. */
function npm(command, cwd, timeout) {
  // With a warm cache and no network, npm view exits 0 with an old version, so npm never sees the user's cache.
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => key.toLowerCase() !== 'npm_config_cache'));
  env.npm_config_cache = join(cwd, 'npm-cache');
  const options = { cwd, env, timeout, killSignal: 'SIGKILL', encoding: 'utf8', windowsHide: true };
  const line = `${command} ${NPM_FLAGS}`;
  // npm is a .cmd file on Windows, which only a shell can start.
  const result = process.platform === 'win32' ? spawnSync(`npm ${line}`, { ...options, shell: true }) : spawnSync('npm', line.split(' '), options);
  if (result.error?.code === 'ENOENT') throw new NpmError('npm was not found on the PATH.');
  if (result.error?.code === 'ETIMEDOUT') throw new NpmError(`npm gave no answer within ${timeout / 1000} seconds.`);
  if (result.error) throw new NpmError(`npm could not run: ${result.error.message}`);
  if (result.status !== 0) {
    const reason = npmReason(result.stderr) || `npm exited with ${result.status ?? result.signal}.`;
    if (/\bEINTEGRITY\b/.test(result.stderr)) throw new Error(`The ${PACKAGE} download does not match the checksum npm published for it, so it was not used.\n${reason}`);
    throw new NpmError(reason);
  }
  return result.stdout.trim();
}

/** The latest published version. Throws NpmError when npm can't be used. */
export function latestVersion() {
  const work = mkdtempSync(join(tmpdir(), 'plainbytes-style-'));
  try {
    const version = npm(`view ${PACKAGE}@latest version`, work, 60_000);
    if (!SEMVER.test(version)) throw new Error(`npm gave ${JSON.stringify(version.slice(0, 80))} as the latest version of ${PACKAGE}, which is not a version number.`);
    return version;
  } finally {
    remove(work);
  }
}

/** Deletes work folders that interrupted runs left behind. Young ones may belong to a run in progress. */
function removeStaleWork(root) {
  for (const name of readdirSync(root).filter((name) => name.startsWith(WORK_PREFIX))) {
    const dir = join(root, name);
    try {
      if (Date.now() - statSync(dir).mtimeMs > WORK_MAX_AGE) rmSync(dir, { recursive: true, force: true });
    } catch {
      // another run may have deleted it, and a leftover does no harm
    }
  }
}

function makeWorkFolder(root) {
  try {
    mkdirSync(root, { recursive: true });
    removeStaleWork(root);
    return mkdtempSync(join(root, WORK_PREFIX));
  } catch (e) {
    throw new Error(`Could not write to the cache folder ${root}: ${e.message}\nSet ${CACHE_VARIABLE} to a folder that is writable.`);
  }
}

function moveIntoCache(unpacked, target, version, work) {
  for (let attempt = 1; ; attempt++) {
    try {
      return renameSync(unpacked, target);
    } catch (e) {
      if (isComplete(target, version)) return; // another run finished first
      if (attempt > 1 || !existsSync(target)) throw new Error(`Could not move the download to ${target}: ${e.message}\nSet ${CACHE_VARIABLE} to a folder that is writable.`);
    }
    // What is there is damaged, such as by a cache cleaner, so move it aside to be deleted with the work folder.
    try {
      renameSync(target, join(work, 'damaged'));
    } catch {
      // the second attempt reports it, or finds another run's copy
    }
  }
}

function download(version) {
  const root = cacheRoot();
  const target = join(root, version);
  if (isComplete(target, version)) return target;
  const work = makeWorkFolder(root);
  try {
    npm(`pack ${PACKAGE}@${version} --pack-destination=. --dry-run=false --ignore-scripts`, work, 120_000);
    const tarball = readdirSync(work).find((name) => name.endsWith('.tgz'));
    if (!tarball) throw new Error(`npm pack left no file for ${PACKAGE} ${version}.`);
    const tar = spawnSync('tar', ['-xzf', tarball], { cwd: work, timeout: 60_000, encoding: 'utf8', windowsHide: true });
    if (tar.error || tar.status !== 0) throw new Error(`Could not unpack ${PACKAGE} ${version} with tar: ${tar.error?.message ?? tar.stderr.trim()}`);
    const unpacked = join(work, 'package');
    if (!isComplete(unpacked, version)) throw new Error(`The download is not a complete ${PACKAGE} ${version}, so it was not used.`);
    moveIntoCache(unpacked, target, version, work);
    return target;
  } finally {
    remove(work);
  }
}

/** Finds the package for `project`, a folder that need not exist yet. */
export function resolveUi(project = process.cwd()) {
  const installed = findInstalled(project);
  if (installed) return installed;
  try {
    const version = latestVersion();
    return { version, folder: download(version), source: 'npm' };
  } catch (e) {
    if (!(e instanceof NpmError)) throw e;
    let cached;
    try {
      cached = newestCached();
    } catch (cacheError) {
      throw new Error(`Could not get ${PACKAGE} from npm.\n${e.message}\n${cacheError.message}`);
    }
    if (!cached) throw new NpmError(`Could not get ${PACKAGE} from npm, and no version is cached in ${cacheRoot()}.\n${e.message}`);
    console.error(`Could not get the latest ${PACKAGE} from npm, so this uses the cached version ${cached.version}, which may be old.\n${e.message}`);
    return cached;
  }
}

/** The latest version to compare `ui` with, or null when npm can't be used. Only an installed copy needs to ask npm. */
function latestFor(ui) {
  if (ui.source === 'npm') return ui.version;
  if (ui.source === 'cache') return null; // resolveUi already said why
  try {
    return latestVersion();
  } catch (e) {
    console.error(`Could not check for a newer version of ${PACKAGE}, so a newer one may exist.\n${e.message}`);
    return null;
  }
}

function args(argv) {
  const out = { project: undefined, latest: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--latest') out.latest = true;
    else if (argv[i] === '--project') {
      out.project = argv[++i];
      if (!out.project) throw new Error('Missing folder after --project');
    } else throw new Error(`Unknown argument ${argv[i]}`);
  }
  return out;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { project, latest } = args(process.argv.slice(2));
    const ui = resolveUi(project);
    console.log(JSON.stringify(latest ? { ...ui, latest: latestFor(ui) } : ui));
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
