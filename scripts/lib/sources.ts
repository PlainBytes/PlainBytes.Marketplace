import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parse } from 'yaml';
import { z } from 'zod';

const kebab = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const semver = /^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/;

export const MarketplaceSchema = z.strictObject({
  name: z.string().regex(kebab),
  description: z.string().min(1),
  owner: z.strictObject({ name: z.string().min(1), url: z.url().optional() }),
  repository: z.string().regex(/^[^/\s]+\/[^/\s]+$/),
  plugins: z.array(z.string().regex(kebab)).min(1),
});

export const PluginSchema = z.strictObject({
  name: z.string().regex(kebab),
  version: z.string().regex(semver, 'version must be semver (x.y.z)'),
  displayName: z.string().min(1),
  description: z.string().min(1),
  keywords: z.array(z.string()),
  category: z.string().min(1),
});

export type MarketplaceSource = z.infer<typeof MarketplaceSchema>;
export type PluginSource = z.infer<typeof PluginSchema>;

function parseWith<T>(schema: z.ZodType<T>, text: string, where: string): T {
  const result = schema.safeParse(parse(text));
  if (result.success) return result.data;
  const issues = result.error.issues.map((i) => {
    const keys = i.code === 'unrecognized_keys' ? ` ${i.keys.join(', ')}` : '';
    return `${i.path.join('.') || '(root)'} ${i.message}${keys}`;
  });
  throw new Error(`${where}: ${issues.join('; ')}`);
}

async function readIfExists(path: string): Promise<string | null> {
  try {
    return await readFile(path, 'utf8');
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw e;
  }
}

export async function loadMarketplace(root: string): Promise<{ marketplace: MarketplaceSource; plugins: PluginSource[] }> {
  const marketplace = parseWith(MarketplaceSchema, await readFile(join(root, 'marketplace.yml'), 'utf8'), 'marketplace.yml');
  const plugins: PluginSource[] = [];
  for (const dir of marketplace.plugins) {
    const rel = `plugins/${dir}/plugin.yml`;
    const text = await readIfExists(join(root, rel));
    if (text === null) throw new Error(`marketplace.yml lists ${dir} but ${rel} is missing`);
    const plugin = parseWith(PluginSchema, text, rel);
    if (plugin.name !== dir) throw new Error(`${rel}: name ${plugin.name} does not match folder ${dir}`);
    plugins.push(plugin);
  }
  return { marketplace, plugins };
}
