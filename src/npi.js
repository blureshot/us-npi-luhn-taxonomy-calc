/* us-npi-luhn-taxonomy-calc: offline format check of US National Provider
 * Identifiers (NPI). An NPI is 10 digits; the last one is a Luhn check digit
 * computed over the first 9 digits with the card-issuer prefix 80840 in front
 * (CMS "NPI Check Digit" method: add the constant 24 to the Luhn sum).
 * The check only proves the number is well formed. It does not prove that the
 * NPI was issued or is active: for that, look it up in the NPPES registry.
 * MIT License. No dependencies, no network, works in Node and in the browser.
 */
(function (root) {
  'use strict';

  var PREFIX = '80840';
  var PREFIX_CONSTANT = 24; // Luhn contribution of 80840 when it precedes 10 digits

  /* Entity types in NPPES ("Entity Type Code"). The NPI number itself does not
   * encode the type: both start with 1 or 2. */
  var ENTITY_TYPES = [
    { code: '1', name: 'Type 1 Individual', who: 'Individual health care providers: physicians, dentists, nurse practitioners, pharmacists, therapists and others, including sole proprietors.', rule: 'One NPI per person for life, whatever the number of practice locations or employers.' },
    { code: '2', name: 'Type 2 Organization', who: 'Organization providers: hospitals, group practices, clinics, pharmacies, labs, home health agencies, DME suppliers, incorporated individuals.', rule: 'An organization may get separate NPIs for subparts (for example each location or department that bills on its own).' }
  ];

  /* A few common NUCC Health Care Provider Taxonomy codes for reference.
   * Not the full code set: the NUCC list has several hundred codes. */
  var TAXONOMY_EXAMPLES = [
    { code: '207Q00000X', name: 'Family Medicine (physician)', type: '1' },
    { code: '207R00000X', name: 'Internal Medicine (physician)', type: '1' },
    { code: '208D00000X', name: 'General Practice (physician)', type: '1' },
    { code: '363L00000X', name: 'Nurse Practitioner', type: '1' },
    { code: '1223G0001X', name: 'General Practice (dentist)', type: '1' },
    { code: '152W00000X', name: 'Optometrist', type: '1' },
    { code: '183500000X', name: 'Pharmacist', type: '1' },
    { code: '225100000X', name: 'Physical Therapist', type: '1' },
    { code: '282N00000X', name: 'General Acute Care Hospital', type: '2' },
    { code: '261QP2300X', name: 'Clinic/Center, Primary Care', type: '2' },
    { code: '333600000X', name: 'Pharmacy', type: '2' },
    { code: '3336C0003X', name: 'Community/Retail Pharmacy', type: '2' }
  ];

  function digitsOnly(raw) { return String(raw == null ? '' : raw).replace(/[\s\-.]/g, ''); }

  /* Luhn sum of the 9 base digits with the 80840 prefix, plus the steps. */
  function luhnSteps(base9) {
    var sum = PREFIX_CONSTANT, steps = [];
    for (var i = 8; i >= 0; i--) {
      var d = +base9.charAt(i), doubled = (8 - i) % 2 === 0, v = d;
      if (doubled) { v = d * 2; if (v > 9) v -= 9; }
      steps.unshift({ digit: d, doubled: doubled, value: v });
      sum += v;
    }
    return { sum: sum, steps: steps };
  }

  function checkDigit(base9) {
    var s = digitsOnly(base9);
    if (!/^\d{9}$/.test(s)) throw new Error('checkDigit needs exactly 9 digits');
    return (10 - luhnSteps(s).sum % 10) % 10;
  }

  /* Plain Luhn check of any digit string (used to cross-check 80840 + NPI). */
  function luhnValid(str) {
    var sum = 0;
    for (var i = str.length - 1, k = 0; i >= 0; i--, k++) {
      var v = +str.charAt(i);
      if (k % 2 === 1) { v *= 2; if (v > 9) v -= 9; }
      sum += v;
    }
    return sum % 10 === 0;
  }

  function validate(raw) {
    var s = digitsOnly(raw);
    var r = { input: String(raw), npi: s, valid: false, errors: [], warnings: [] };
    if (!s) { r.errors.push('empty'); return r; }
    if (!/^\d+$/.test(s)) { r.errors.push('contains characters other than digits'); return r; }
    if (s.length !== 10) { r.errors.push('must be 10 digits, got ' + s.length); return r; }
    var l = luhnSteps(s.slice(0, 9));
    r.expectedCheckDigit = (10 - l.sum % 10) % 10;
    r.checkDigit = +s.charAt(9);
    r.luhnSum = l.sum;
    r.steps = l.steps;
    r.luhnString = PREFIX + s;
    if (r.expectedCheckDigit !== r.checkDigit) r.errors.push('check digit should be ' + r.expectedCheckDigit + ', got ' + r.checkDigit);
    if (!/^[12]/.test(s)) r.warnings.push('first digit is ' + s.charAt(0) + '; NPIs issued so far start with 1 or 2');
    r.valid = r.errors.length === 0;
    return r;
  }

  function taxonomyFormat(code) {
    var c = String(code || '').trim().toUpperCase();
    if (!c) return { code: c, valid: false, error: 'empty' };
    if (!/^[0-9A-Z]{9}X$/.test(c)) return { code: c, valid: false, error: 'a taxonomy code is 10 characters, letters and digits, ending in X' };
    var known = null;
    for (var i = 0; i < TAXONOMY_EXAMPLES.length; i++) if (TAXONOMY_EXAMPLES[i].code === c) known = TAXONOMY_EXAMPLES[i];
    return { code: c, valid: true, known: known };
  }

  function entityType(v) {
    var s = String(v || '').trim().toLowerCase();
    if (s === '1' || /^(type ?1|individual|person)$/.test(s)) return '1';
    if (s === '2' || /^(type ?2|organi[sz]ation|org)$/.test(s)) return '2';
    return null;
  }

  /* Minimal CSV parser: quoted fields, doubled quotes, commas, CRLF. */
  function parseCsv(text) {
    var rows = [], row = [], f = '', q = false, s = String(text);
    for (var i = 0; i < s.length; i++) {
      var ch = s.charAt(i);
      if (q) {
        if (ch === '"') { if (s.charAt(i + 1) === '"') { f += '"'; i++; } else q = false; } else f += ch;
      } else if (ch === '"') q = true;
      else if (ch === ',' || ch === ';' || ch === '\t') { row.push(f); f = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && s.charAt(i + 1) === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
      else f += ch;
    }
    if (f !== '' || row.length) { row.push(f); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (c) { return c.trim() !== ''; }); });
  }

  /* Check a CSV (or a plain list, one NPI per line). The NPI column is the one
   * named npi (any case) or else the first column. Optional columns named
   * entity_type / type and taxonomy / taxonomy_code are checked too. */
  function checkBatch(text) {
    var rows = parseCsv(text);
    var head = rows.length ? rows[0].map(function (h) { return h.trim().toLowerCase().replace(/[\s-]+/g, '_'); }) : [];
    var hasHeader = head.some(function (h) { return /^(npi|npi_number|entity_type|type|taxonomy|taxonomy_code)$/.test(h) || /[a-z]/.test(h) && !/^\d/.test(h); });
    var idx = { npi: 0, type: -1, tax: -1 };
    if (hasHeader) {
      var n = head.findIndex(function (h) { return h === 'npi' || h === 'npi_number'; });
      idx.npi = n === -1 ? 0 : n;
      idx.type = head.findIndex(function (h) { return h === 'entity_type' || h === 'entity_type_code' || h === 'type'; });
      idx.tax = head.findIndex(function (h) { return h === 'taxonomy' || h === 'taxonomy_code' || h === 'primary_taxonomy'; });
      rows = rows.slice(1);
    }
    var seen = {}, out = [], tot = { rows: 0, valid: 0, invalid: 0, duplicates: 0, warnings: 0 };
    rows.forEach(function (r, i) {
      var line = i + (hasHeader ? 2 : 1);
      var v = validate(r[idx.npi] || '');
      var row = { line: line, npi: v.npi, valid: v.valid, errors: v.errors.slice(), warnings: v.warnings.slice(), duplicateOf: null };
      if (idx.type !== -1 && (r[idx.type] || '').trim()) {
        row.entityType = entityType(r[idx.type]);
        if (!row.entityType) row.warnings.push('unknown entity type "' + r[idx.type].trim() + '" (use 1 or 2)');
      }
      if (idx.tax !== -1 && (r[idx.tax] || '').trim()) {
        var t = taxonomyFormat(r[idx.tax]);
        row.taxonomy = t.code;
        if (!t.valid) row.warnings.push('taxonomy ' + t.code + ': ' + t.error);
        else if (t.known && row.entityType && t.known.type !== row.entityType) row.warnings.push('taxonomy ' + t.code + ' (' + t.known.name + ') is usually Type ' + t.known.type);
      }
      if (v.valid) {
        if (seen[v.npi]) { row.duplicateOf = seen[v.npi]; tot.duplicates++; } else seen[v.npi] = line;
      }
      tot.rows++; v.valid ? tot.valid++ : tot.invalid++;
      if (row.warnings.length) tot.warnings++;
      out.push(row);
    });
    tot.uniqueValid = Object.keys(seen).length;
    return { header: hasHeader, columns: idx, totals: tot, rows: out };
  }

  function csvCell(v) { v = String(v == null ? '' : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  function batchCsv(b) {
    var lines = [['line', 'npi', 'result', 'errors', 'warnings', 'duplicate_of_line'].join(',')];
    b.rows.forEach(function (r) { lines.push([r.line, r.npi, r.valid ? 'valid' : 'invalid', r.errors.join('; '), r.warnings.join('; '), r.duplicateOf || ''].map(csvCell).join(',')); });
    return lines.join('\n') + '\n';
  }

  var api = { PREFIX: PREFIX, PREFIX_CONSTANT: PREFIX_CONSTANT, ENTITY_TYPES: ENTITY_TYPES, TAXONOMY_EXAMPLES: TAXONOMY_EXAMPLES,
    luhnSteps: luhnSteps, checkDigit: checkDigit, luhnValid: luhnValid, validate: validate, taxonomyFormat: taxonomyFormat,
    entityType: entityType, parseCsv: parseCsv, checkBatch: checkBatch, batchCsv: batchCsv };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.NpiCalc = api;
})(this);
