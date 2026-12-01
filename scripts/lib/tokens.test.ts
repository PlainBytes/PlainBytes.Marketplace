import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { tokensCss, tokensAvalonia, componentsCss } from './tokens.ts';

const style = new URL('../../plugins/plainbytes-style/style/', import.meta.url).pathname;
const tokens = JSON.parse(readFileSync(style + 'tokens.json', 'utf8'));
const bundle = readFileSync(style + 'components/bundle.css', 'utf8');
const siteStyles = new URL('../../../PlainBytes.Site/src/styles/', import.meta.url).pathname;
const css = tokensCss(tokens, '0.1.0');

function vars(block: string): Map<string, string> {
  return new Map([...block.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
}
function split(text: string): { light: Map<string, string>; dark: Map<string, string> } {
  const at = text.indexOf('@media (prefers-color-scheme: dark)');
  return { light: vars(text.slice(0, at)), dark: vars(text.slice(at)) };
}

test('matches site tokens', { skip: !existsSync(siteStyles + 'tokens.css') && 'PlainBytes.Site not checked out' }, () => {
  const site = split(readFileSync(siteStyles + 'tokens.css', 'utf8'));
  const ours = split(css);
  for (const [k, v] of site.light) assert.equal(ours.light.get(k), v, k);
  assert.deepEqual(ours.dark, site.dark);
  assert.match(css, /color-scheme: light dark;/);
});

test('type styles become variables', () => {
  const { light } = split(css);
  assert.equal(light.get('--type-display-size'), '56px');
  assert.equal(light.get('--type-display-weight'), '700');
  assert.equal(light.get('--type-display-line-height'), '1.04');
  assert.equal(light.get('--type-display-tracking'), '-0.025em');
  for (const n of ['display', 'title', 'heading', 'subheading', 'body', 'body-small', 'label', 'code', 'version'])
    assert.ok(light.has(`--type-${n}-size`), n);
  assert.equal(light.get('--type-code-family'), 'var(--font-mono)');
});

test('single-value colours only in :root', () => {
  const { light, dark } = split(css);
  assert.equal(light.get('--logo-indigo'), '#5039f2');
  assert.ok(!dark.has('--logo-indigo'));
});

test('css stamps version', () => {
  assert.match(css.split('\n')[0], /plainbytes-style v0\.1\.0 — generated, do not edit/);
});

test('avalonia dictionary', () => {
  const x = tokensAvalonia(tokens, '0.1.0');
  assert.match(x, /plainbytes-style v0\.1\.0 — generated, do not edit/);
  assert.match(x, /<ResourceDictionary\.ThemeDictionaries>/);
  const light = x.slice(x.indexOf('x:Key="Light"'), x.indexOf('x:Key="Dark"'));
  const dark = x.slice(x.indexOf('x:Key="Dark"'));
  assert.match(light, /<Color x:Key="Indigo">#5039F2<\/Color>/);
  assert.match(dark, /<Color x:Key="Indigo">#8C7DFF<\/Color>/);
  assert.match(light, /<SolidColorBrush x:Key="IndigoBrush" Color="\{DynamicResource Indigo\}" \/>/);
  assert.match(x, /<x:Double x:Key="Space4">16<\/x:Double>/);
  assert.match(x, /<FontFamily x:Key="FontSans">Archivo, Helvetica Neue, Arial<\/FontFamily>/);
  assert.match(x, /<x:Double x:Key="TypeDisplaySize">56<\/x:Double>/);
  // balanced tags
  const open = (x.match(/<ResourceDictionary[\s>]/g) ?? []).length;
  const close = (x.match(/<\/ResourceDictionary>/g) ?? []).length;
  assert.equal(open, close);
});

test('components css drops import and stamps version', () => {
  const out = componentsCss(bundle, '0.1.0');
  assert.ok(!out.includes('@import'));
  assert.match(out.split('\n')[0], /plainbytes-style v0\.1\.0/);
});

test('components css equals site components', { skip: !existsSync(siteStyles + 'components.css') && 'PlainBytes.Site not checked out' }, () => {
  const strip = (s: string) => s.split('\n').filter((l) => !l.startsWith('/* PlainBytes components,') && !l.includes('generated, do not edit')).join('\n').trim();
  assert.equal(strip(componentsCss(bundle, '0.1.0')), strip(readFileSync(siteStyles + 'components.css', 'utf8')));
});
