// Lists plugin versions that have no `<plugin>@<version>` tag yet, with their changelog notes.
// Usage: node scripts/pending-releases.ts   (reads tags from `git tag`; prints JSON lines)
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { loadMarketplace } from './lib/sources.ts';

export type PendingRelease = { plugin: string; version: string; tag: string; notes: string };

export function changelogSection(changelog: string, version: string): string | null {
  const lines = changelog.split('\n');
  const start = lines.findIndex((l) => l.trim() === `## ${version}`);
  if (start < 0) return null;
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((l) => /^##\s/.test(l));
  return (end < 0 ? rest : rest.slice(0, end)).join('\n').trim();
}

export async function pendingReleases(root: string, tags: Set<string>): Promise<PendingRelease[]> {
  const { plugins } = await loadMarketplace(root);
  const out: PendingRelease[] = [];
  for (const p of plugins) {
    const tag = `${p.name}@${p.version}`;
    const rel = `plugins/${p.name}/CHANGELOG.md`;
    const text = existsSync(join(root, rel)) ? await readFile(join(root, rel), 'utf8') : '';
    const notes = changelogSection(text, p.version);
    if (notes === null) throw new Error(`${rel} has no "## ${p.version}" section`);
    if (!tags.has(tag)) out.push({ plugin: p.name, version: p.version, tag, notes });
  }
  return out;
}

/** Plugins whose files changed since the tag of their current version: they need a version bump. */
export async function unbumpedPlugins(root: string): Promise<string[]> {
  const { plugins } = await loadMarketplace(root);
  const tags = new Set(execFileSync('git', ['tag', '--list'], { cwd: root, encoding: 'utf8' }).split('\n').filter(Boolean));
  return plugins.filter((p) => {
    const tag = `${p.name}@${p.version}`;
    if (!tags.has(tag)) return false;
    const changed = execFileSync('git', ['diff', '--name-only', tag, 'HEAD', '--', `plugins/${p.name}`], { cwd: root, encoding: 'utf8' });
    return changed.trim() !== '';
  }).map((p) => p.name);
}

if (import.meta.main) {
  try {
    const root = new URL('../', import.meta.url).pathname;
    if (process.argv.includes('--check-bumps')) {
      const stale = await unbumpedPlugins(root);
      for (const p of stale) console.error(`plugins/${p} changed since its last release: bump version in plugins/${p}/plugin.yml and add a CHANGELOG.md section`);
      process.exit(stale.length ? 1 : 0);
    }
    const tags = new Set(execFileSync('git', ['tag', '--list'], { cwd: root, encoding: 'utf8' }).split('\n').filter(Boolean));
    for (const r of await pendingReleases(root, tags)) console.log(JSON.stringify(r));
  } catch (e) {
    console.error((e as Error).message);
    process.exit(1);
  }
}
