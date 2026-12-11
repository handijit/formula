# Changelog

All notable changes to this package are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and the package follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.0.0] - 2026-12-12

First release under the `@handijitcom` scope: previously `@handijit/formula` 0.1.6, unpublished.
The exports, signatures and declarations are those of 0.1.6, and so are the results apart from
the changes and fixes below; [the README's migration table](./README.md#migrating-from-handijitformula)
lists them.

### Changed

- **Renamed** to `@handijitcom/formula`. The peers are `@handijitcom/decimal` ^1.0.0 (for
  `divideRounded`), `@handijitcom/date` ^1.0.0 (the calendar: `addDays`, `daysBetween`,
  `getDaysInMonth`, `getIsoWeekday`) and `@handijitcom/tr` ^1.1.0 (`toLowerTr`, `compareTr`,
  `foldTurkish`), in place of `@handijit/decimal` and `@handijit/tr`.
- Text is ordered by `@handijitcom/tr`'s `compareTr`, the Turkish collation of `Intl.Collator`,
  in place of the old tr's own table. Turkish letters, digits and spaces order as before (100,000
  random pairs agree); ASCII punctuation, symbols, other scripts and texts that differ only in
  which accent they carry (`"á"` and `"à"`) can order differently. Two texts the collation calls
  equal but that are not equal (a zero-width space inside one) are ordered by their code units,
  so `<=` and `>=` together still mean `=`.
- Names fold with `@handijitcom/tr`'s `foldTurkish`, which drops every combining mark; the old
  `foldText` dropped only U+0300 to U+036F. A name with a mark outside that block (`tu᷄tar`)
  is now the name without it, as accents are everywhere else.
- The source follows the house layout (one public unit per module, the language engine in
  `core/`, internal helpers apart); the development tooling comes from `@handijitcom/config`. The
  vendored `@handijit/program-tools` and its `contract` gate are gone from the package.
- The build check also fails on a dynamic `import(` in the bundle, besides `eval` and the
  `Function` constructor.

### Fixed

- `compileFormula` gave a part's own issue after the issues of its parts (a call's
  `argument-count` or `unknown-function` after its arguments' issues, a comparison's or the
  result's type issue after its operands'), out of the text order its documentation promised.
  The issues now come in the order of the text; two at one place keep the order of the check.
- A host function declared with a hole in its `parameters` (`[a, , b]`) compiled without
  checking the argument in the hole, and its call then threw an internal `TypeError` ("Cannot
  read properties of undefined"). The hole is now a `TypeError` at compile time naming the
  parameter, like `undefined`.
- `compileFormulaSet` took time in the square of a long chain's length (20,000 formulas each
  reading the one before: about 11 s; now about 60 ms): after the cycle search it looked for a
  ring from every formula, on a cycle or not. It now looks only from the formulas of a cycle not
  yet named, inside their strongly connected component, and neither search nor the ordering
  recurses, so no chain can overflow the stack.
- The "did you mean" search measured every unknown name against every variable in full: a
  formula of 150 long unknown names took about 2.4 s against 1,000 variables, one of 3,300 short
  ones 6.7 s. It now computes only the cells near the diagonal that can decide, stops at a row
  past the limit and asks once per unknown name (now under 20 ms). The suggestions are the same.
- A number written against a digit that is not ASCII (`12٣`, `2²`) was reported with a span that
  stopped before that digit, and one written against a letter outside the BMP (`12𝐀`) was an
  `unexpected-token` at the letter. Both are now an `invalid-number` ("Sayı ile ad bitişik
  yazılmış") spanning the number and what it runs into, like `12ab`.

[Unreleased]: https://github.com/handijit/formula/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/handijit/formula/releases/tag/v1.0.0
