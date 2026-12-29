# US NPI validator: Luhn check digit, batch CSV, entity types

[![test](https://github.com/blureshot/us-npi-luhn-taxonomy-calc/actions/workflows/test.yml/badge.svg)](https://github.com/blureshot/us-npi-luhn-taxonomy-calc/actions/workflows/test.yml)
[![Open in StackBlitz](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/blureshot/us-npi-luhn-taxonomy-calc)

**Open the page:** https://blureshot.github.io/us-npi-luhn-taxonomy-calc/

Offline format check of US National Provider Identifiers (NPI) as CMS defines them, in the browser and as a Node CLI (`npi-calc`). No dependencies, no network, MIT licensed.

A valid result means the number is **well formed**. It does not mean the NPI was issued, belongs to a given provider or is active: that is only in the NPPES registry.

## The rule

An NPI has 10 digits. The 10th is a check digit computed with the Luhn formula (ISO/IEC 7812) over the first 9 digits with the health industry prefix `80840` in front. CMS describes a shortcut: run Luhn on the 9 digits alone and add the constant **24**, which is what the prefix contributes.

Example from CMS, base digits `123456789`:

| Step | Value |
|---|---|
| Base digits | 1 2 3 4 5 6 7 8 9 |
| Double every second digit from the right, starting with the rightmost (1, 3, 5, 7, 9) | 2 2 6 4 10 6 14 8 18 |
| Subtract 9 from results above 9 | 2 2 6 4 1 6 5 8 9 |
| Sum (43) + 24 | 67 |
| Check digit = next multiple of 10 minus the sum | 70 - 67 = **3** |

Full NPI: `1234567893`. The test suite checks the shortcut against plain Luhn on `80840` + NPI for 5,000 random numbers.

NPIs issued so far start with 1 or 2. Another first digit gives a warning, not an error.

## Entity types

| Code | Type | Who |
|---|---|---|
| 1 | Type 1 Individual | Individual providers: physicians, dentists, nurse practitioners, pharmacists, therapists, sole proprietors. One NPI per person. |
| 2 | Type 2 Organization | Hospitals, group practices, clinics, pharmacies, labs, home health agencies, DME suppliers, incorporated individuals. Subparts may get their own NPIs. |

The number does not encode the type: both types start with 1 or 2. `npi-calc --types` also prints a few common NUCC taxonomy codes (for example `207Q00000X` Family Medicine, `282N00000X` General Acute Care Hospital). It is a short sample, not the full NUCC list. Taxonomy codes are format checked: 10 characters, letters and digits, ending in `X`.

## Command line

Node.js 18 or newer, nothing to install:

```
git clone https://github.com/blureshot/us-npi-luhn-taxonomy-calc
cd us-npi-luhn-taxonomy-calc

$ node bin/npi-calc.js 1234567893
1234567893  valid
  base digits    123456789
  after doubling 2 2 6 4 1 6 5 8 9
  sum + 24       67
  check digit    3 (number has 3)
  Luhn string    808401234567893

$ node bin/npi-calc.js --check-digit 123456789
1234567893

$ node bin/npi-calc.js --csv examples/providers.csv
9 rows: 7 valid, 2 invalid, 1 duplicates, 6 unique valid, 2 with warnings
  line 6: 1234567890 invalid: check digit should be 3, got 0
  line 7: 1456789019 valid: duplicate of line 3
  line 8: 12345678 invalid: must be 10 digits, got 8
  line 9: 1122334455 valid: taxonomy 207Q00000X (Family Medicine (physician)) is usually Type 1
  line 10: 3000000000 valid: first digit is 3; NPIs issued so far start with 1 or 2; taxonomy 207Q0000: a taxonomy code is 10 characters, letters and digits, ending in X
```

```
cat npis.txt | node bin/npi-calc.js --csv - --out-csv > npi_check.csv
node bin/npi-calc.js --csv providers.csv --json
node bin/npi-calc.js --types
```

CSV input: the NPI column is the one named `npi` (or `npi_number`), else the first column. Optional `entity_type` (1, 2, individual, organization) and `taxonomy_code` columns are checked too. Commas, semicolons and tabs work as separators. The numbers in `examples/` are made up test values with a correct check digit.

Exit code: 0 when all numbers are valid, 3 when at least one is invalid, 1 on a usage or read error.

## Homebrew

```sh
brew install blureshot/tap/us-npi-luhn-taxonomy-calc
npi-calc --help
```

## Docker

Public image (`node:20-alpine`, runs as a non-root user):

```sh
docker run --rm ghcr.io/blureshot/us-npi-luhn-taxonomy-calc 1234567893
docker run --rm -i ghcr.io/blureshot/us-npi-luhn-taxonomy-calc --csv - < providers.csv
```

## Library

```js
const n = require('./src/npi.js');
n.validate('1234567893');     // { valid: true, expectedCheckDigit: 3, luhnSum: 67, ... }
n.checkDigit('123456789');    // 3
n.checkBatch(csvText).totals; // { rows, valid, invalid, duplicates, uniqueValid, warnings }
n.taxonomyFormat('207Q00000X');
```

In the browser the same API is on `window.NpiCalc`.

## Tests

```
node --test test/*.test.js
```

## Related

Need the provider behind a number, with taxonomy, practice addresses and status from the NPPES data? [NPIPulse](https://npipulse.com/?utm_source=github&utm_campaign=npi-luhn-calc) looks it up.

## License

MIT, see [LICENSE](LICENSE).
