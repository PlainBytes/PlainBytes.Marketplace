// A local npm registry that serves @plainbytes/ui, so tests run the real npm without the network.
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { promisify } from 'node:util';

const NAME = '@plainbytes/ui';

export interface UiRegistry {
  url: string;
  /** Versions whose tarball was requested, in order. */
  downloads: string[];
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
    'package.json': `${JSON.stringify({ name: NAME, version })}\n`,
    'dist/tokens.css': `/* @plainbytes/ui v${version} */\n`,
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
