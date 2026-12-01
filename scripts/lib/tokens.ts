// Turns the style guide's tokens.json into tokens.css and an Avalonia resource dictionary,
// and the component bundle into components.css.

type Themed = { light: string; dark: string };
type Token = { name: string; value: string | Themed };
type TypeStyle = { name: string; fontSize: string; lineHeight: string; fontWeight: number; letterSpacing?: string };
export type Tokens = {
  color: { tokens: Token[] };
  type: { families: { sans: string; mono: string }; groups: { family: 'sans' | 'mono'; styles: TypeStyle[] }[] };
} & Record<'spacing' | 'radius' | 'chamfer' | 'angle' | 'line-width', { tokens: Token[] }>;

const DIMENSION_GROUPS = ['spacing', 'radius', 'chamfer', 'angle', 'line-width'] as const;
const stamp = (version: string) => `plainbytes-style v${version} — generated, do not edit`;
const themed = (v: Token['value']): v is Themed => typeof v === 'object';

function typeStyles(t: Tokens): (TypeStyle & { family: 'sans' | 'mono' })[] {
  return t.type.groups.flatMap((g) => g.styles.map((s) => ({ ...s, family: g.family })));
}

export function tokensCss(input: unknown, version: string): string {
  const t = input as Tokens;
  const root: string[] = ['  color-scheme: light dark;'];
  for (const c of t.color.tokens) root.push(`  --${c.name}: ${themed(c.value) ? c.value.light : c.value};`);
  for (const g of DIMENSION_GROUPS) for (const d of t[g].tokens) root.push(`  --${d.name}: ${d.value};`);
  root.push(`  --font-sans: ${t.type.families.sans};`, `  --font-mono: ${t.type.families.mono};`);
  for (const s of typeStyles(t)) {
    root.push(
      `  --type-${s.name}-family: var(--font-${s.family});`,
      `  --type-${s.name}-size: ${s.fontSize};`,
      `  --type-${s.name}-line-height: ${s.lineHeight};`,
      `  --type-${s.name}-weight: ${s.fontWeight};`,
    );
    if (s.letterSpacing) root.push(`  --type-${s.name}-tracking: ${s.letterSpacing};`);
  }
  const dark = t.color.tokens.filter((c) => themed(c.value)).map((c) => `    --${c.name}: ${(c.value as Themed).dark};`);
  return [
    `/* ${stamp(version)}. PlainBytes design tokens (light and dark). */`,
    ':root {', ...root, '}', '',
    '@media (prefers-color-scheme: dark) {', '  :root {', ...dark, '  }', '}', '',
  ].join('\n');
}

const pascal = (kebab: string) => kebab.split('-').map((p) => p[0].toUpperCase() + p.slice(1)).join('');
const num = (v: string) => Number.parseFloat(v);
const round = (n: number) => String(Math.round(n * 100) / 100);
const GENERIC_FONTS = new Set(['sans-serif', 'serif', 'monospace', 'ui-monospace', 'system-ui']);
const xamlFamily = (css: string) =>
  css.split(',').map((f) => f.trim().replace(/^"(.*)"$/, '$1')).filter((f) => !GENERIC_FONTS.has(f)).join(', ');

export function tokensAvalonia(input: unknown, version: string): string {
  const t = input as Tokens;
  const theme = (key: 'light' | 'dark') => {
    const lines = [`      <ResourceDictionary x:Key="${key === 'light' ? 'Light' : 'Dark'}">`];
    for (const c of t.color.tokens) {
      const hex = (themed(c.value) ? c.value[key] : c.value).toUpperCase();
      lines.push(`        <Color x:Key="${pascal(c.name)}">${hex}</Color>`);
      lines.push(`        <SolidColorBrush x:Key="${pascal(c.name)}Brush" Color="{DynamicResource ${pascal(c.name)}}" />`);
    }
    lines.push('      </ResourceDictionary>');
    return lines;
  };
  const shared: string[] = [];
  for (const g of DIMENSION_GROUPS) {
    for (const d of t[g].tokens) {
      const value = String(d.value);
      if (g === 'radius') shared.push(`  <CornerRadius x:Key="${pascal(d.name)}">${round(num(value))}</CornerRadius>`);
      else shared.push(`  <x:Double x:Key="${pascal(d.name)}">${round(num(value))}</x:Double>`);
    }
  }
  shared.push(
    `  <FontFamily x:Key="FontSans">${xamlFamily(t.type.families.sans)}</FontFamily>`,
    `  <FontFamily x:Key="FontMono">${xamlFamily(t.type.families.mono)}</FontFamily>`,
  );
  for (const s of typeStyles(t)) {
    const key = `Type${pascal(s.name)}`;
    const size = num(s.fontSize);
    shared.push(
      `  <x:Double x:Key="${key}Size">${round(size)}</x:Double>`,
      `  <x:Double x:Key="${key}LineHeight">${round(size * num(s.lineHeight))}</x:Double>`,
      `  <FontWeight x:Key="${key}Weight">${s.fontWeight}</FontWeight>`,
      `  <x:Double x:Key="${key}LetterSpacing">${round(size * (s.letterSpacing ? num(s.letterSpacing) : 0))}</x:Double>`,
    );
  }
  return [
    `<!-- ${stamp(version)}. PlainBytes design tokens for Avalonia. Merge into App.axaml; colours follow the theme variant. -->`,
    '<ResourceDictionary xmlns="https://github.com/avaloniaui"',
    '                    xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml">',
    '  <ResourceDictionary.ThemeDictionaries>',
    ...theme('light'), ...theme('dark'),
    '  </ResourceDictionary.ThemeDictionaries>',
    ...shared,
    '</ResourceDictionary>', '',
  ].join('\n');
}

export function componentsCss(bundle: string, version: string): string {
  const body = bundle.split('\n').filter((l) => !l.startsWith('@import')).join('\n').replace(/^\n+/, '');
  return `/* ${stamp(version)}. PlainBytes components; load after tokens.css. Fonts: Archivo 400-700, JetBrains Mono 400/500. */\n${body}`;
}
