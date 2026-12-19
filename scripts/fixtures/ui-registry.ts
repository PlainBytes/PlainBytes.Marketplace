// A local npm registry that serves @plainbytes/ui, so tests run the real npm without the network.
import { execFile, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { TestContext } from 'node:test';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { promisify } from 'node:util';

const NAME = '@plainbytes/ui';

// The stylesheets and assets in the real package's exports, so a path that projects can't import fails here too.
const EXPORTS = {
  './tokens.css': './dist/tokens.css',
  './components.css': './dist/components.css',
  './fonts.css': './dist/fonts.css',
  './tokens.json': './dist/tokens.json',
  './assets/*': './assets/*',
  './package.json': './package.json',
};

export interface UiRegistry {
  url: string;
  /** Versions whose tarball was requested, in order. */
  downloads: string[];
  /** How often the package's metadata was requested. */
  readonly lookups: number;
  publish(version: string, options?: PublishOptions): Promise<void>;
  /** Holds tarball responses until `count` requests are waiting, then answers only the first. */
  holdDownloads(count: number): void;
  /** Answers the requests still held. */
  releaseDownloads(): void;
  /** Stops listening, which leaves `url` on a closed port. */
  close(): Promise<void>;
}

export interface PublishOptions {
  /** Publish a checksum that the tarball doesn't match. */
  wrongIntegrity?: boolean;
  /** What the latest tag and the packument claim, when it differs from the version in the tarball. */
  publishedAs?: string;
}

/** Writes a small @plainbytes/ui package to `folder`. */
export async function writeUiPackage(folder: string, version: string): Promise<void> {
  const files = {
    'package.json': `${JSON.stringify({ name: NAME, version, exports: EXPORTS })}\n`,
    'dist/tokens.css': `/* @plainbytes/ui v${version} */\n`,
    'dist/components.css': `/* @plainbytes/ui components v${version} */\n`,
    'dist/tokens.json': '{}\n',
    'dist/fonts.css': '/* fonts */\n',
    'rules/README.md': '# Rules\n',
    'rules/apps.md': '# Apps\n',
    'components/Button/README.md': '# Button\n',
    'components/Button/preview.html': '<button class="pb-btn">Save</button>\n',
    'assets/marks/system-extensions.png': 'mark',
    'assets/logos/plain-bytes-logo.png': `logo v${version}`,
    'assets/logos/favicon.png': `favicon v${version}`,
  };
  for (const [name, content] of Object.entries(files)) {
    await mkdir(dirname(join(folder, name)), { recursive: true });
    await writeFile(join(folder, name), content);
  }
}

async function pack(version: string): Promise<Buffer> {
  const base = await mkdtemp(join(tmpdir(), 'pb-ui-pack-'));
  try {
    await writeUiPackage(join(base, 'package'), version);
    await promisify(execFile)('tar', ['-czf', 'ui.tgz', 'package'], { cwd: base });
    return await readFile(join(base, 'ui.tgz'));
  } finally {
    await rm(base, { recursive: true, force: true });
  }
}

export async function startUiRegistry(): Promise<UiRegistry> {
  const tarballs = new Map<string, Buffer>();
  const versions: Record<string, unknown> = {};
  const downloads: string[] = [];
  let latest = '';
  let lookups = 0;
  let holdUntil = 0;
  const held: (() => void)[] = [];
  const releaseDownloads = () => {
    for (const send of held.splice(0)) send();
  };

  const sendTarball = (res: ServerResponse, version: string) => {
    downloads.push(version);
    held.push(() => res.writeHead(200, { 'content-type': 'application/octet-stream' }).end(tarballs.get(version)));
    if (!holdUntil) releaseDownloads();
    else if (held.length === holdUntil) held.shift()?.();
  };

  const server = createServer((req, res) => {
    const path = decodeURIComponent(req.url ?? '');
    const version = /^\/@plainbytes\/ui\/-\/ui-(.+)\.tgz$/.exec(path)?.[1];
    if (version && tarballs.has(version)) return sendTarball(res, version);
    if (path === `/${NAME}`) lookups++;
    if (path === `/${NAME}` && latest) {
      return res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ name: NAME, 'dist-tags': { latest }, versions }));
    }
    res.writeHead(404, { 'content-type': 'application/json' }).end('{"error":"not found"}');
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;

  return {
    url,
    downloads,
    get lookups() {
      return lookups;
    },
    async publish(version, { wrongIntegrity = false, publishedAs = version } = {}) {
      const tarball = await pack(version);
      const checksum = createHash('sha512').update(wrongIntegrity ? 'something else' : tarball).digest('base64');
      tarballs.set(publishedAs, tarball);
      versions[publishedAs] = { name: NAME, version: publishedAs, dist: { tarball: `${url}${NAME}/-/ui-${publishedAs}.tgz`, integrity: `sha512-${checksum}` } };
      latest = publishedAs;
    },
    holdDownloads(count) {
      holdUntil = count;
    },
    releaseDownloads() {
      holdUntil = 0;
      releaseDownloads();
    },
    async close() {
      if (!server.listening) return;
      const closed = new Promise((done) => server.close(done));
      server.closeAllConnections();
      await closed;
    },
  };
}

export interface Result { code: number | null; out: string; err: string }

// Async, because the registry answers from this process.
export function run(command: string, args: string[], env: Record<string, string>, cwd: string): Promise<Result> {
  return new Promise((done, failed) => {
    const child = spawn(command, args, { env, cwd });
    const result: Result = { code: null, out: '', err: '' };
    child.stdout.setEncoding('utf8').on('data', (text) => (result.out += text));
    child.stderr.setEncoding('utf8').on('data', (text) => (result.err += text));
    child.on('error', failed).on('close', (code) => done({ ...result, code }));
  });
}

/** A project in its own repository, and an environment where npm only knows a fresh registry. */
export async function setupProject(t: TestContext) {
  const base = await realpath(await mkdtemp(join(tmpdir(), 'pb-ui-')));
  const registry = await startUiRegistry();
  t.after(async () => {
    await registry.close();
    await rm(base, { recursive: true, force: true });
  });
  const [home, temp, cache, project] = ['home', 'temp', 'cache', 'project'].map((name) => join(base, name));
  for (const dir of [home, temp, join(project, '.git')]) await mkdir(dir, { recursive: true });
  const env: Record<string, string> = {
    PATH: process.env.PATH ?? '',
    HOME: home,
    TMPDIR: temp,
    PLAINBYTES_STYLE_CACHE: cache,
    npm_config_cache: join(base, 'npm-cache'),
    npm_config_globalconfig: join(base, 'no-npmrc'),
    npm_config_registry: registry.url,
  };
  return { base, registry, home, temp, cache, project, env };
}

/** Where a project's own copy of the package is. */
export const installed = (dir: string) => join(dir, 'node_modules', NAME);
