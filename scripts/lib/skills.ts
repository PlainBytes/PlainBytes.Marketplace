import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { parse } from 'yaml';

export type SkillFile = { dir: string; frontmatter: Record<string, unknown>; body: string; lines: number };

export function splitFrontmatter(text: string): { frontmatter: Record<string, unknown>; body: string } {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return { frontmatter: {}, body: text };
  const data = parse(m[1]);
  return { frontmatter: data && typeof data === 'object' ? data : {}, body: m[2] };
}

export async function listSkillDirs(pluginDir: string): Promise<string[]> {
  const skillsDir = join(pluginDir, 'skills');
  if (!existsSync(skillsDir)) return [];
  const entries = await readdir(skillsDir, { withFileTypes: true });
  return entries.filter((e) => e.isDirectory() && existsSync(join(skillsDir, e.name, 'SKILL.md')))
    .map((e) => join(skillsDir, e.name)).sort();
}

/** Prose only: fenced code blocks and inline code removed. */
export function prose(markdown: string): string {
  return markdown.replace(/^(```|~~~)[\s\S]*?^\1[^\n]*$/gm, '').replace(/`[^`\n]*`/g, '');
}

const EMOJI = /\p{Extended_Pictographic}/u;
const EXCLAMATION = /\w!(\s|$)/m;
const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** Problems in one Markdown file of a skill: style rules and broken relative references. */
export function checkMarkdown(text: string, file: string, skillDir: string, rel: (p: string) => string): string[] {
  const problems: string[] = [];
  const p = prose(text);
  if (EMOJI.test(p)) problems.push(`${rel(file)}: contains emoji`);
  if (EXCLAMATION.test(p)) problems.push(`${rel(file)}: exclamation mark in prose`);
  const withoutFences = text.replace(/^(```|~~~)[\s\S]*?^\1[^\n]*$/gm, '');
  for (const m of withoutFences.replace(/`[^`\n]*`/g, '').matchAll(/\]\(([^)\s]+)\)/g)) {
    const target = m[1];
    if (/^([a-z][a-z0-9+.-]*:|#|\/\/)/i.test(target)) continue;
    const path = target.split('#')[0];
    if (path && !existsSync(resolve(dirname(file), path))) problems.push(`${rel(file)}: broken link ${target}`);
  }
  for (const m of withoutFences.matchAll(/`((?:references|scripts|assets)\/[^`\s<>*]+)[^`]*`/g)) {
    if (!existsSync(join(skillDir, m[1]))) problems.push(`${rel(file)}: missing ${m[1]}`);
  }
  return problems;
}

export async function checkSkill(skillDir: string, root: string): Promise<{ name: string | null; problems: string[] }> {
  const rel = (p: string) => relative(root, p);
  const file = join(skillDir, 'SKILL.md');
  const text = await readFile(file, 'utf8');
  const { frontmatter } = splitFrontmatter(text);
  const problems: string[] = [];
  const folder = skillDir.split('/').pop() as string;
  const name = typeof frontmatter.name === 'string' ? frontmatter.name : null;
  if (!name) problems.push(`${rel(file)}: frontmatter name is required`);
  else if (name !== folder) problems.push(`${rel(file)}: name ${name} does not match folder ${folder}`);
  else if (!KEBAB.test(name)) problems.push(`${rel(file)}: name ${name} must be kebab-case`);
  const description = frontmatter.description;
  if (typeof description !== 'string' || description.length === 0) problems.push(`${rel(file)}: frontmatter description is required`);
  else if (description.length > 1024) problems.push(`${rel(file)}: description is over 1024 characters`);
  if (text.split('\n').length > 500) problems.push(`${rel(file)}: over 500 lines; move detail into references/`);
  problems.push(...checkMarkdown(text, file, skillDir, rel));
  const refs = join(skillDir, 'references');
  if (existsSync(refs)) {
    for (const f of (await readdir(refs)).filter((f) => f.endsWith('.md')).sort()) {
      problems.push(...checkMarkdown(await readFile(join(refs, f), 'utf8'), join(refs, f), skillDir, rel));
    }
  }
  return { name, problems };
}
