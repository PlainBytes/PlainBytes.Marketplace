// Generates every harness manifest and the style-review scripts from the hand-written sources.
// Usage: node scripts/generate.ts [--check]
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { emitAll, type OutFile } from './lib/emit.ts';
import { loadMarketplace } from './lib/sources.ts';

const STYLE_PLUGIN = 'plainbytes-style';

/** style-review also works when it is installed without apply-style, so it has its own copy of the scripts. */
async function reviewScripts(root: string): Promise<OutFile[]> {
  const skills = `plugins/${STYLE_PLUGIN}/skills`;
  return Promise.all(['ui.mjs', 'vendor.mjs'].map(async (name) => ({
    path: `${skills}/style-review/scripts/${name}`,
    content: await readFile(join(root, skills, 'apply-style/scripts', name), 'utf8'),
  })));
}

async function current(path: string): Promise<string | null> {
  return existsSync(path) ? readFile(path, 'utf8') : null;
}

export async function generate(root: string, opts: { check: boolean }): Promise<{ written: string[]; stale: string[] }> {
  const { marketplace, plugins } = await loadMarketplace(root);
  const hasStyle = plugins.some((p) => p.name === STYLE_PLUGIN);
  const files = [...emitAll(marketplace, plugins), ...(hasStyle ? await reviewScripts(root) : [])];
  const written: string[] = [];
  const stale: string[] = [];
  for (const f of files) {
    const abs = join(root, f.path);
    if ((await current(abs)) === f.content) continue;
    if (opts.check) {
      stale.push(f.path);
      continue;
    }
    await mkdir(dirname(abs), { recursive: true });
    await writeFile(abs, f.content);
    written.push(f.path);
  }
  return { written, stale };
}

if (import.meta.main) {
  const check = process.argv.includes('--check');
  const root = new URL('../', import.meta.url).pathname;
  try {
    const { written, stale } = await generate(root, { check });
    for (const p of written) console.log(`wrote: ${p}`);
    for (const p of stale) console.error(`stale: ${p}`);
    if (stale.length) {
      console.error('Generated files are out of date: run npm run generate');
      process.exit(1);
    }
    if (!check && !written.length) console.log('Everything up to date.');
  } catch (e) {
    console.error((e as Error).message);
    process.exit(1);
  }
}
