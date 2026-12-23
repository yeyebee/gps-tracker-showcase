import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { samples, mask, newKey, seal, readField } from '../src/security/fields.js';

const [north] = samples;
const rootText = path => readFile(new URL('../' + path, import.meta.url), 'utf8');

test('full values round trip, masking affects only display', async () => {
  const key = await newKey();
  assert.equal(key.extractable, false);
  assert.equal(key.algorithm.length, 256);
  for (const sample of samples) {
    const packet = await seal(key, sample);
    assert.deepEqual(Object.keys(packet).sort(), ['ciphertext', 'iv', 'version']);
    assert.equal(atob(packet.iv).length, 12);
    assert.equal(atob(packet.ciphertext).length, Buffer.byteLength(sample.value) + 16);
    assert.equal(await readField(key, sample, packet, 'masked'), mask(sample.value, sample.visible));
    assert.equal(await readField(key, sample, packet, 'full'), sample.value);
  }
  assert.equal(mask('가상구 구름길 42', 3), '가상구•••');
});

test('denied access never requires the key or packet, unknown modes fail closed', async () => {
  assert.equal(await readField(null, north, null, 'denied'), null);
  await assert.rejects(readField(null, north, null, 'other'), /Unknown view/);
  await assert.rejects(readField(null, north, { version: 2 }, 'full'), /Unknown envelope/);
});

test('repeated writes to one field produce distinct IVs and ciphertext', async () => {
  const key = await newKey();
  const first = await seal(key, north);
  const next = await seal(key, north);
  assert.notEqual(first.iv, next.iv);
  assert.notEqual(first.ciphertext, next.ciphertext);
  assert.equal(await readField(key, north, next, 'full'), north.value);
});

test('a different table, row, field, key or altered packet cannot be used', async () => {
  const key = await newKey();
  const packet = await seal(key, north);
  const rejected = { name: 'OperationError' };
  for (const slot of ['P02/07/north', 'P01/08/north', 'P01/07/east']) {
    await assert.rejects(readField(key, { ...north, slot }, packet, 'masked'), rejected);
  }
  await assert.rejects(readField(await newKey(), north, packet, 'full'), rejected);
  const bytes = Buffer.from(packet.ciphertext, 'base64');
  bytes[0] ^= 1;
  const altered = { ...packet, ciphertext: bytes.toString('base64') };
  await assert.rejects(readField(key, north, altered, 'full'), rejected);
});

test('SQL and browser use identical synthetic inputs and the table shows masked results', async () => {
  const sql = await rootText('demo/postgres/roundtrip.sql');
  const doc = await rootText('docs/security-engineering.md');
  assert.equal(samples.length, 5);
  for (const { slot, value, visible } of samples) {
    assert.ok(sql.includes("('" + slot + "', '" + value + "', " + visible + ")"));
    const row = doc.split('\n').find(line => line.startsWith('| ') && line.includes(slot));
    const cells = row.split('|').map(part => part.trim().replaceAll(String.fromCharCode(96), ''));
    assert.equal(cells[2], mask(value, visible));
    assert.equal(cells[3], 'NULL');
    assert.match(cells[4], /^[A-Za-z0-9+/]{14}…[A-Za-z0-9+/=]{10}$/);
    assert.equal(cells[5], cells[2]);
    assert.equal(cells[6], '일치');
    assert.ok(!doc.includes(value));
  }
});

test('catalog totals follow the listed fields across 23 public aliases', async () => {
  const lines = (await rootText('docs/security-engineering.md')).split('\n');
  const rows = lines.filter(line => /^\| P\d\d \|/.test(line));
  assert.equal(rows.length, 23);
  let count = 0;
  rows.forEach((line, i) => {
    const [, alias, , fields, total] = line.split('|').map(part => part.trim());
    assert.equal(alias, 'P' + String(i + 1).padStart(2, '0'));
    assert.equal(fields.split(', ').length, Number(total));
    count += Number(total);
  });
  assert.equal(count, 55);
});
