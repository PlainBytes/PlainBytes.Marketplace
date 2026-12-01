// Checks plugins and skills. Usage: node scripts/validate.ts
import { existsSync } from 'node:fs';
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { checkSkill, listSkillDirs } from './lib/skills.ts';
import { loadMarketplace } from './lib/sources.ts';

export async function validate(root: string): Promise<string[]> {
  const problems: string[] = [];
  const { marketplace } = await loadMarketplace(root);
  const listed = new Set(marketplace.plugins);
  const folders = existsSync(join(root, 'plugins'))
    ? (await readdir(join(root, 'plugins'), { withFileTypes: true })).filter((e) => e.isDirectory()).map((e) => e.name).sort()
    : [];
  for (const f of folders) if (!listed.has(f)) problems.push(`plugins/${f}: folder is not listed in marketplace.yml`);
  const owners = new Map<string, string[]>();
  for (const plugin of marketplace.plugins) {
    const skillsRoot = join(root, 'plugins', plugin, 'skills');
    if (existsSync(skillsRoot)) {
      for (const e of await readdir(skillsRoot, { withFileTypes: true })) {
        if (e.isDirectory() && !existsSync(join(skillsRoot, e.name, 'SKILL.md'))) problems.push(`plugins/${plugin}/skills/${e.name}: folder has no SKILL.md`);
      }
    }
    const skillDirs = await listSkillDirs(join(root, 'plugins', plugin));
    if (!skillDirs.length) problems.push(`plugins/${plugin}: has no skills`);
    for (const dir of skillDirs) {
      const { name, problems: p } = await checkSkill(dir, root);
      problems.push(...p);
      if (name) owners.set(name, [...(owners.get(name) ?? []), plugin]);
    }
  }
  for (const [name, plugins] of owners) {
    if (plugins.length > 1) problems.push(`skill ${name} is defined in more than one plugin (${plugins.join(', ')}); OpenCode skill ids are global`);
  }
  return problems;
}

if (import.meta.main) {
  try {
    const problems = await validate(new URL('../', import.meta.url).pathname);
    for (const p of problems) console.error(p);
    if (problems.length) process.exit(1);
    console.log('Plugins and skills are valid.');
  } catch (e) {
    console.error((e as Error).message);
    process.exit(1);
  }
}
