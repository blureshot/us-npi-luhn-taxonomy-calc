#!/usr/bin/env node
'use strict';
const fs = require('fs');
const n = require('../src/npi.js');
const HELP = `npi-calc: offline format check of US NPI numbers (10 digits, Luhn with prefix 80840)

Usage:
  npi-calc 1234567893 [more NPIs ...]     check one or more numbers, show the Luhn steps
  npi-calc --check-digit 123456789        print the full NPI for 9 base digits
  npi-calc --csv providers.csv            check a CSV or a plain list (one NPI per line)
  cat list.txt | npi-calc --csv -         read the list from stdin
  npi-calc --types                        Type 1 / Type 2 entity reference and taxonomy examples

Options:
  --json        print JSON
  --out-csv     with --csv: print a result CSV (line,npi,result,errors,warnings,duplicate_of_line)

CSV input: the NPI column is the one named "npi" (else the first column).
Optional columns entity_type (1, 2, individual, organization) and taxonomy_code
are format checked. A valid result means the number is well formed. It does not
mean the NPI was issued or is active: check that in the NPPES registry.
Exit code: 0 all valid, 3 at least one invalid, 1 usage or read error.`;

function showOne(r) {
  if (r.valid) console.log(`${r.npi}  valid` + (r.warnings.length ? ` (${r.warnings.join('; ')})` : ''));
  else console.log(`${r.npi || r.input}  invalid: ${r.errors.join('; ')}`);
  if (r.steps) {
    console.log(`  base digits    ${r.npi.slice(0, 9)}`);
    console.log(`  after doubling ${r.steps.map((s) => s.value).join(' ')}`);
    console.log(`  sum + 24       ${r.luhnSum}`);
    console.log(`  check digit    ${r.expectedCheckDigit} (number has ${r.checkDigit})`);
    console.log(`  Luhn string    ${r.luhnString}`);
  }
}

function main(argv) {
  if (!argv.length || argv.includes('--help') || argv.includes('-h')) { console.log(HELP); return argv.length ? 0 : 1; }
  const json = argv.includes('--json');
  if (argv.includes('--types')) {
    if (json) { console.log(JSON.stringify({ entityTypes: n.ENTITY_TYPES, taxonomyExamples: n.TAXONOMY_EXAMPLES }, null, 2)); return 0; }
    n.ENTITY_TYPES.forEach((t) => console.log(`Entity type ${t.code}: ${t.name}\n  ${t.who}\n  ${t.rule}`));
    console.log('\nThe NPI number does not encode the entity type: both types start with 1 or 2.');
    console.log('\nTaxonomy code examples (NUCC, not the full list):');
    n.TAXONOMY_EXAMPLES.forEach((t) => console.log(`  ${t.code}  Type ${t.type}  ${t.name}`));
    return 0;
  }
  const ci = argv.indexOf('--check-digit');
  if (ci !== -1) {
    try { const b = String(argv[ci + 1] || '').replace(/\D/g, ''); const full = b + n.checkDigit(b); console.log(json ? JSON.stringify({ base: b, checkDigit: +full[9], npi: full }) : full); return 0; }
    catch (e) { console.error(e.message); return 1; }
  }
  const si = argv.indexOf('--csv');
  if (si !== -1) {
    const file = argv[si + 1];
    let text;
    try { text = !file || file === '-' || file.startsWith('--') ? fs.readFileSync(0, 'utf8') : fs.readFileSync(file, 'utf8'); } catch (e) { console.error('Cannot read input: ' + e.message); return 1; }
    const b = n.checkBatch(text);
    if (json) console.log(JSON.stringify(b, null, 2));
    else if (argv.includes('--out-csv')) process.stdout.write(n.batchCsv(b));
    else {
      const t = b.totals;
      console.log(`${t.rows} rows: ${t.valid} valid, ${t.invalid} invalid, ${t.duplicates} duplicates, ${t.uniqueValid} unique valid, ${t.warnings} with warnings`);
      b.rows.forEach((r) => {
        const notes = r.errors.concat(r.warnings, r.duplicateOf ? ['duplicate of line ' + r.duplicateOf] : []);
        if (!r.valid || notes.length) console.log(`  line ${r.line}: ${r.npi} ${r.valid ? 'valid' : 'invalid'}${notes.length ? ': ' + notes.join('; ') : ''}`);
      });
    }
    return b.totals.invalid ? 3 : 0;
  }
  const nums = argv.filter((a) => !a.startsWith('--'));
  const res = nums.map(n.validate);
  if (json) console.log(JSON.stringify(res.length === 1 ? res[0] : res, null, 2));
  else res.forEach(showOne);
  return res.every((r) => r.valid) ? 0 : 3;
}
process.exitCode = main(process.argv.slice(2));
