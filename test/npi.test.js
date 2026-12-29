'use strict';
const test = require('node:test');
const assert = require('node:assert');
const n = require('../src/npi.js');

test('CMS example: base 123456789 has check digit 3', () => {
  assert.strictEqual(n.checkDigit('123456789'), 3);
  const r = n.validate('1234567893');
  assert.strictEqual(r.valid, true);
  assert.strictEqual(r.luhnSum, 67);
  assert.strictEqual(r.luhnString, '808401234567893');
  assert.deepStrictEqual(r.steps.map((s) => s.value), [2, 2, 6, 4, 1, 6, 5, 8, 9]);
});

test('wrong check digit is reported with the expected one', () => {
  const r = n.validate('1234567890');
  assert.strictEqual(r.valid, false);
  assert.match(r.errors[0], /should be 3, got 0/);
});

test('length and character errors', () => {
  assert.match(n.validate('12345678').errors[0], /10 digits, got 8/);
  assert.match(n.validate('12345678901').errors[0], /got 11/);
  assert.match(n.validate('12345abc93').errors[0], /other than digits/);
  assert.match(n.validate('').errors[0], /empty/);
});

test('spaces, dashes and dots are ignored', () => {
  assert.strictEqual(n.validate(' 123-456 789.3 ').valid, true);
});

test('first digit other than 1 or 2 is a warning, not an error', () => {
  const r = n.validate('3000000000');
  assert.strictEqual(r.valid, true);
  assert.match(r.warnings[0], /start with 1 or 2/);
});

test('prefix constant 24 matches plain Luhn on 80840 + NPI (5,000 random bases)', () => {
  for (let i = 0; i < 5000; i++) {
    const b = String(Math.floor(Math.random() * 1e9)).padStart(9, '0');
    const cd = n.checkDigit(b);
    assert.strictEqual(n.luhnValid('80840' + b + cd), true);
    assert.strictEqual(n.luhnValid('80840' + b + ((cd + 1) % 10)), false);
  }
});

test('checkDigit rejects input that is not 9 digits', () => {
  assert.throws(() => n.checkDigit('12345'), /exactly 9 digits/);
});

test('taxonomy code format', () => {
  assert.strictEqual(n.taxonomyFormat('207q00000x').valid, true);
  assert.strictEqual(n.taxonomyFormat('207Q00000X').known.name, 'Family Medicine (physician)');
  assert.strictEqual(n.taxonomyFormat('207Q0000').valid, false);
  assert.strictEqual(n.taxonomyFormat('207Q00000Y').valid, false);
  assert.strictEqual(n.taxonomyFormat('390200000X').known, null);
});

test('entity type names', () => {
  assert.strictEqual(n.entityType('Individual'), '1');
  assert.strictEqual(n.entityType('type 2'), '2');
  assert.strictEqual(n.entityType('Organisation'), '2');
  assert.strictEqual(n.entityType('3'), null);
  assert.strictEqual(n.ENTITY_TYPES.length, 2);
});

test('CSV parser handles quotes and CRLF', () => {
  assert.deepStrictEqual(n.parseCsv('a,"b, c","d ""q"""\r\n1,2,3\r\n\r\n'), [['a', 'b, c', 'd "q"'], ['1', '2', '3']]);
});

test('batch with header finds columns, duplicates and type mismatch', () => {
  const b = n.checkBatch('name,NPI,entity_type,taxonomy_code\nA,1234567893,2,261QP2300X\nB,1234567893,2,261QP2300X\nC,1234567890,1,207Q00000X\nD,1456789019,2,207Q00000X\n');
  assert.strictEqual(b.header, true);
  assert.strictEqual(b.columns.npi, 1);
  assert.deepStrictEqual([b.totals.rows, b.totals.valid, b.totals.invalid, b.totals.duplicates, b.totals.uniqueValid], [4, 3, 1, 1, 2]);
  assert.strictEqual(b.rows[1].duplicateOf, 2);
  assert.match(b.rows[3].warnings[0], /usually Type 1/);
});

test('plain list without header', () => {
  const b = n.checkBatch('1234567893\n1456789019\n123\n');
  assert.strictEqual(b.header, false);
  assert.deepStrictEqual([b.totals.valid, b.totals.invalid], [2, 1]);
  assert.strictEqual(b.rows[2].line, 3);
});

test('result CSV', () => {
  const csv = n.batchCsv(n.checkBatch('1234567893\n1234567890\n'));
  assert.strictEqual(csv, 'line,npi,result,errors,warnings,duplicate_of_line\n1,1234567893,valid,,,\n2,1234567890,invalid,"check digit should be 3, got 0",,\n');
});
