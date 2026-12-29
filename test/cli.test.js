'use strict';
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');
const bin = path.join(__dirname, '..', 'bin', 'npi-calc.js');
const ex = path.join(__dirname, '..', 'examples', 'providers.csv');

test('cli checks one NPI and shows the steps', () => {
  const out = execFileSync(process.execPath, [bin, '1234567893']).toString();
  assert.match(out, /^1234567893  valid\n/);
  assert.match(out, /sum \+ 24\s+67/);
});

test('cli exits 3 on an invalid NPI', () => {
  const r = spawnSync(process.execPath, [bin, '1234567890']);
  assert.strictEqual(r.status, 3);
  assert.match(r.stdout.toString(), /should be 3, got 0/);
});

test('cli --check-digit', () => {
  assert.strictEqual(execFileSync(process.execPath, [bin, '--check-digit', '123456789']).toString(), '1234567893\n');
});

test('cli --csv on the example file', () => {
  const r = spawnSync(process.execPath, [bin, '--csv', ex]);
  assert.strictEqual(r.status, 3);
  assert.match(r.stdout.toString(), /^9 rows: 7 valid, 2 invalid, 1 duplicates, 6 unique valid, 2 with warnings/);
});

test('cli --csv from stdin with --out-csv', () => {
  const out = execFileSync(process.execPath, [bin, '--csv', '-', '--out-csv'], { input: '1234567893\n' }).toString();
  assert.strictEqual(out, 'line,npi,result,errors,warnings,duplicate_of_line\n1,1234567893,valid,,,\n');
});

test('cli --types and --json', () => {
  assert.match(execFileSync(process.execPath, [bin, '--types']).toString(), /Type 1 Individual[\s\S]*Type 2 Organization/);
  const j = JSON.parse(execFileSync(process.execPath, [bin, '--json', '1234567893']).toString());
  assert.strictEqual(j.valid, true);
});

test('cli --help', () => {
  assert.match(execFileSync(process.execPath, [bin, '--help']).toString(), /^npi-calc:/);
});
