import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { scenario } from '../demo/scenario.js';

const base = new URL('https://example.org/project/');
const root = new URL('../', import.meta.url);

test('both demos and their assets resolve under a project path', async () => {
  const visited = new Set();
  async function check(url) {
    assert.ok(url.href.startsWith(base.href), url.href);
    const path = url.href.slice(base.href.length) || 'index.html';
    if (visited.has(path)) return;
    visited.add(path);
    const file = new URL(path, root);
    assert.ok((await stat(file)).isFile(), path);
    const text = await readFile(file, 'utf8');
    const references = path.endsWith('.html') ? /(?:src|href)="([^"]+)"/g :
      path.endsWith('.css') ? /url\("([^"]+)"\)/g : /from '([^']+\.js)'/g;
    for (const [, target] of text.matchAll(references)) {
      if (target.startsWith('https://github.com/')) continue;
      await check(new URL(target, url));
    }
  }
  await check(base);
  for (const path of ['demo/security.html', 'demo/app.js', 'demo/grid.svg',
    'src/domain/monthlySummary.js', 'src/security/fields.js', 'demo/postgres/roundtrip.sql']) {
    assert.ok(visited.has(path), path);
  }
});

test('consent withdrawal changes delivery and leaves the synthetic fleet intact', () => {
  assert.equal(scenario('fleet', true).allowedCount, 0);
  assert.equal(scenario('fleet', true).summary.totalKm, 5);
  assert.equal(scenario('recipient', true).rows.length, 0);
  assert.equal(scenario('recipient', false).summary.totalKm, 3.2);
});
