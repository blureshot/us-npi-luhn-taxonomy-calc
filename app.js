(function () {
  'use strict';
  var N = window.NpiCalc, $ = function (id) { return document.getElementById(id); };
  var EX = 'npi,name,entity_type,taxonomy_code\n1234567893,Test Clinic A,2,261QP2300X\n1456789019,Test Person B,1,207Q00000X\n1987654328,Test Person C,individual,363L00000X\n2234567891,Test Pharmacy D,organization,3336C0003X\n1234567890,Typo E,1,207R00000X\n1456789019,Duplicate of B,1,207Q00000X\n12345678,Too short F,1,207Q00000X\n1122334455,Test Person G,2,207Q00000X\n';
  var last = null;
  function cell(tr, t, cls) { var td = document.createElement('td'); td.textContent = t; if (cls) td.className = cls; tr.appendChild(td); }
  function kv(dl, k, v) { var dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = k; dd.textContent = v; dl.appendChild(dt); dl.appendChild(dd); }
  function one() {
    var r = N.validate($('one').value), st = $('steps');
    $('verdict').textContent = r.valid ? 'Valid format' + (r.warnings.length ? ' (' + r.warnings[0] + ')' : '') : 'Invalid: ' + r.errors[0];
    $('verdict').className = 'big ' + (r.valid ? (r.warnings.length ? 'warn' : 'good') : 'bad');
    st.textContent = '';
    if (r.steps) {
      kv(st, 'Base digits', r.npi.slice(0, 9));
      kv(st, 'After doubling', r.steps.map(function (s) { return s.value; }).join(' '));
      kv(st, 'Sum + 24', String(r.luhnSum));
      kv(st, 'Check digit', r.expectedCheckDigit + ' (number has ' + r.checkDigit + ')');
      kv(st, 'Luhn string', r.luhnString);
    }
  }
  function nine() {
    var s = $('nine').value.replace(/\D/g, '');
    $('cd').textContent = s.length === 9 ? 'NPI ' + s + N.checkDigit(s) : 'Enter 9 digits (now ' + s.length + ')';
  }
  function batch() {
    var b = N.checkBatch($('list').value), t = b.totals, body = document.querySelector('#tbl tbody');
    last = b; body.textContent = '';
    $('sum').textContent = t.rows + ' rows: ' + t.valid + ' valid, ' + t.invalid + ' invalid, ' + t.duplicates + ' duplicates, ' + t.uniqueValid + ' unique valid, ' + t.warnings + ' with warnings.';
    b.rows.forEach(function (r) {
      var tr = document.createElement('tr');
      var notes = r.errors.concat(r.warnings, r.duplicateOf ? ['duplicate of line ' + r.duplicateOf] : []);
      cell(tr, r.line); cell(tr, r.npi); cell(tr, r.valid ? 'valid' : 'invalid', r.valid ? 'good' : 'bad'); cell(tr, notes.join('; '));
      body.appendChild(tr);
    });
  }
  function ref() {
    var tb = document.querySelector('#types tbody'), xb = document.querySelector('#tax tbody');
    N.ENTITY_TYPES.forEach(function (x) { var tr = document.createElement('tr'); cell(tr, x.name); cell(tr, x.who); cell(tr, x.rule); tb.appendChild(tr); });
    N.TAXONOMY_EXAMPLES.forEach(function (x) { var tr = document.createElement('tr'); cell(tr, x.code); cell(tr, 'Type ' + x.type); cell(tr, x.name); xb.appendChild(tr); });
  }
  $('dl').addEventListener('click', function () {
    if (!last) return;
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([N.batchCsv(last)], { type: 'text/csv' }));
    a.download = 'npi_check.csv'; document.body.appendChild(a); a.click(); a.remove();
  });
  $('ex').addEventListener('click', function () { $('list').value = EX; batch(); });
  $('one').addEventListener('input', one); $('nine').addEventListener('input', nine); $('list').addEventListener('input', batch);
  $('list').value = EX; one(); nine(); batch(); ref();
})();
