import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { z } from 'zod';

const assets = new URL('../plugins/plainbytes-site/skills/site-onboard/assets/', import.meta.url).pathname;
const siteTemplates = new URL('../../PlainBytes.Site/templates/', import.meta.url).pathname;
const read = (f: string) => readFileSync(assets + f, 'utf8');

test('template manifest validates against the schema', () => {
  const schema = z.fromJSONSchema(JSON.parse(read('plainbytes.schema.json')));
  const result = schema.safeParse(parse(read('plainbytes.yml')));
  assert.ok(result.success, JSON.stringify(result.error?.issues));
});

test('schema rejects unknown keys', () => {
  const schema = z.fromJSONSchema(JSON.parse(read('plainbytes.schema.json')));
  assert.equal(schema.safeParse({ name: 'x', summary: 'y', docz: [] }).success, false);
  assert.equal(schema.safeParse({ name: 'x' }).success, false);
});

test('template points at the marketplace schema', () => {
  assert.match(read('plainbytes.yml').split('\n')[0],
    /\$schema=https:\/\/raw\.githubusercontent\.com\/PlainBytes\/PlainBytes\.Marketplace\/main\/plugins\/plainbytes-site\/skills\/site-onboard\/assets\/plainbytes\.schema\.json$/);
});

test('notify workflow dispatches project-released', () => {
  const wf = parse(read('notify-site.yml'));
  assert.deepEqual(wf.on, { release: { types: ['published'] } });
  assert.deepEqual(wf.permissions, {});
  assert.match(read('notify-site.yml'), /event_type=project-released/);
  assert.match(read('notify-site.yml'), /secrets\.SITE_DISPATCH_TOKEN/);
});

const site = existsSync(siteTemplates + 'plainbytes.schema.json');
test('schema matches the site copy', { skip: !site && 'PlainBytes.Site not checked out' }, () => {
  assert.equal(read('plainbytes.schema.json'), readFileSync(siteTemplates + 'plainbytes.schema.json', 'utf8'));
});
test('notify workflow matches the site copy', { skip: !site && 'PlainBytes.Site not checked out' }, () => {
  assert.equal(read('notify-site.yml'), readFileSync(siteTemplates + 'notify-site.yml', 'utf8'));
});
