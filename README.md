# @handijitcom/formula

[![npm](https://img.shields.io/npm/v/@handijitcom/formula)](https://www.npmjs.com/package/@handijitcom/formula)
[![downloads](https://img.shields.io/npm/dm/@handijitcom/formula)](https://www.npmjs.com/package/@handijitcom/formula)
[![license](https://img.shields.io/npm/l/@handijitcom/formula)](./LICENSE)

> Formerly `@handijit/formula` 0.1.6 (never published to npm). See
> [Migrating from @handijit/formula](#migrating-from-handijitformula).

A safe expression language for Han Dijit's desktop programs: the conditions of approval and
reminder rules, price and commission rules, the calculation templates of a quotation. A user
writes `tutar >= 1000 ve tür içinde ["fatura"; "irsaliye"]` in Turkish; the package parses it
with its own parser (never `eval`), checks it against the variables and functions the host
declares, tells what is wrong in Turkish with the exact place in the text, and evaluates it
exactly, rounding once.

- **No code from text.** A hand-written lexer and recursive-descent parser build a tree that
  the evaluator walks. No `eval`, no `Function`, no property access on host objects beyond the
  declared names; the build check fails if either word ever appears in the bundle.
- **Exact numbers.** Inside a formula a number is a fraction of two `BigInt`s, so `1 / 3 * 3`
  is 1. It is rounded once, half away from zero, on the way out, with `@handijitcom/decimal`'s
  `divideRounded`, to the scale the host asks for.
- **Turkish as people write it.** A decimal comma (`12,5`), `;` between values, `%20` for a
  percentage, keywords `ve`, `veya`, `değil`, `doğru`, `yanlış`, `boş`, `içinde`, Turkish
  function names (`EĞER`, `YUVARLA`, `GÜNEKLE`), all written in any case with or without
  Turkish letters (`GUNEKLE`, `eger`).
- **A static check with Turkish messages.** Unknown names with a "did you mean", calls with the
  wrong number or type of values, comparisons of different types, a result of the wrong type:
  every problem at once, in the order of the text, each with a code, a message and its start and
  end, for an editor to underline.
- **Typed variables from the host.** Numbers at a declared scale (a `Kurus`, a `Qty4`, a
  `Price4` are passed as the safe integers they are stored as), text, booleans, calendar days,
  lists, each nullable or not; a value of the wrong type is the host's `TypeError`, never a
  wrong answer.
- **Calendar days through `@handijitcom/date`.** `BUGÜN()`, `TARİH`, `GÜNEKLE`, `AYEKLE`,
  `AYSONU`, `GÜNFARKI`, `HAFTANINGÜNÜ`: the calendar is `date`'s, and today is the host's, read in
  the company's time zone.
- **Host functions.** A program adds its own functions, such as working days over a holiday
  calendar, with declared parameter and result types.
- **Formula sets.** Named formulas that read one another (`ara_toplam`, `kdv`, `toplam`),
  checked together, ordered by their dependencies, every formula on a cycle named in a
  `cycle` issue.
- **Bounded.** At most 10 000 characters, 100 levels deep, 30 digits a number, and every
  intermediate number below 2^512: no formula can make an evaluation slow or overflow the stack.
- **Three peers, no dependencies**: `@handijitcom/decimal`, `@handijitcom/date` and
  `@handijitcom/tr`.
- **250 tests, 100 % coverage** of statements, branches, functions and lines.
- **Size**: 24.72 kB gzip for the entry as shipped (unminified ESM, with comments).

## Table of contents

- [Requirements](#requirements)
- [Installation](#installation)
- [Quick start](#quick-start)
- [When to use it](#when-to-use-it)
- [The language](#the-language)
- [Functions](#functions)
- [Numbers, scales and rounding](#numbers-scales-and-rounding)
- [`boş`: a value that is not there](#boş-a-value-that-is-not-there)
- [API reference](#api-reference)
- [Guides](#guides)
- [Issues](#issues)
- [Errors](#errors)
- [Security](#security)
- [Bundle size](#bundle-size)
- [TypeScript](#typescript)
- [FAQ](#faq)
- [Migrating from @handijit/formula](#migrating-from-handijitformula)
- [Contributing](#contributing)
- [Releasing](#releasing)
- [License](#license)

## Requirements

- Node.js 24 or later, Electron's main process, a renderer, a browser or a worker: the package
  uses `BigInt`, Unicode property escapes and `Intl.Collator` with Turkish (every official
  Node.js build and every current browser has it).
- The peers `@handijitcom/decimal` (^1.0.0), `@handijitcom/date` (^1.0.0) and
  `@handijitcom/tr` (^1.1.0), which a program installs anyway.

## Installation

```sh
npm install @handijitcom/formula @handijitcom/decimal @handijitcom/date @handijitcom/tr
```

## Quick start

```ts
import { compileFormula, evaluateFormula } from "@handijitcom/formula";

const compiled = compileFormula(
  'tutar >= 1000 ve tür içinde ["fatura"; "irsaliye"]',
  {
    variables: {
      tutar: { type: "number", scale: 2, nullable: true }, // a Kurus: 1.500,00 TL is 150000
      tür: { type: "text" },
    },
    result: { type: "boolean" },
  }
);

if (compiled.ok) {
  evaluateFormula(compiled.formula, { tutar: 150_000, tür: "Fatura" });
  // → { ok: true, value: true }
  evaluateFormula(compiled.formula, { tutar: null, tür: "Fatura" });
  // → { ok: true, value: false }: a bound does not hold without an amount
} else {
  // Every issue, with a Turkish message and its place in the text.
  compiled.issues; // [{ code, message, start, end }, …]
}
```

A mistake comes back as an issue, never as an exception:

```ts
compileFormula("tutr > 1000", {
  variables: { tutar: { type: "number", scale: 2 } },
  result: { type: "boolean" },
});
// → { ok: false, issues: [{ code: "unknown-name", start: 0, end: 4,
//      message: "“tutr” adında bir değer yok. Bunu mu demek istediniz: tutar?" }] }
```

## When to use it

Use it wherever a user, not a programmer, writes a rule the program evaluates: an approval
chain's condition, a reminder's condition, a price, discount or commission rule, a tariff's
special calculation, a quotation's calculation template, a template's condition, a workflow
transition's guard. It is the one owner of condition and expression evaluation: no package
writes its own.

Do not use it for a fixed calculation the program itself does: a line amount, VAT or a currency
conversion is a direct call to `@handijitcom/decimal`. Do not use it to template text; a template
language uses this package for its conditions.

## The language

| Written                   | Means                                                                                    |
| ------------------------- | ---------------------------------------------------------------------------------------- |
| `12`, `12,5`, `0,0450`    | A number. The decimal separator is the comma; no thousands separator; at most 30 digits. |
| `%20`, `%12,5`            | A percentage: `%20` is 0,2, so `tutar * %20` is a fifth of `tutar`.                      |
| `"metin"`                 | Text in straight double quotes; `""` inside is one quote: `"say ""merhaba"""`.           |
| `doğru`, `yanlış`         | True and false.                                                                          |
| `boş`                     | No value (see [`boş`](#boş-a-value-that-is-not-there)).                                  |
| `tutar`, `cari.grup`      | A variable the host declared: letters, digits and `_`, in dot-separated parts.           |
| `YUVARLA(x; 2)`           | A function call; values are separated by `;`.                                            |
| `[1; 2; 3]`, `["a"; "b"]` | A list of values of one type, for `içinde` and `TOPLA`.                                  |
| `( … )`                   | Grouping.                                                                                |

Operators, loosest first:

| Operators                           | Works on                                                        | Gives   |
| ----------------------------------- | --------------------------------------------------------------- | ------- |
| `veya`                              | booleans                                                        | boolean |
| `ve`                                | booleans                                                        | boolean |
| `değil`                             | a boolean                                                       | boolean |
| `=` `<>` `<` `<=` `>` `>=` `içinde` | two values of one type; `içinde` a value and a list of its type | boolean |
| `&`                                 | text: joins it                                                  | text    |
| `+` `-`                             | numbers                                                         | number  |
| `*` `/`                             | numbers                                                         | number  |
| `-` (in front)                      | a number                                                        | number  |

- Names, keywords and function names are read without regard to case and accents: `Tutar`,
  `TUTAR` and `tutar` are one name, `GÜNEKLE` and `gunekle` one function, `VE` and `ve` one
  keyword. A name is matched by `@handijitcom/tr`'s `foldTurkish`.
- Text compares without regard to case, by the Turkish rule (`"IŞIK" = "ışık"`, `"İZMİR" =
"izmir"`, but `"I" <> "i"`); accents count (`"kar" <> "kâr"`). `<` and `>` order text in
  Turkish alphabetical order (`"c" < "ç" < "d"`, `@handijitcom/tr`'s `compareTr`), days by date,
  numbers by value. Booleans and lists are not ordered.
- A comparison does not chain: `1 < x < 5` is a mistake; write `1 < x ve x < 5`.
- A day takes no `+` or `-`: `GÜNEKLE(vade; 30)`, `AYEKLE(vade; 1)` and `GÜNFARKI(a; b)` say
  which arithmetic is meant.
- `ve` and `veya` evaluate their right side only when it decides the result; `EĞER` evaluates
  only the branch it picks. So `adet <> 0 ve tutar / adet > 5` never divides by zero.

## Functions

| Function                          | Gives                                                                                                                                            |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `EĞER(koşul; doğruysa; yanlışsa)` | The second value when the condition holds, the third otherwise (a blank condition does not hold). Only the chosen value is evaluated.            |
| `BOŞMU(değer)`                    | Whether the value is blank.                                                                                                                      |
| `EĞERBOŞSA(değer; yerine)`        | The value, or the second one when it is blank (evaluated only then).                                                                             |
| `YUVARLA(sayı; hane)`             | The number rounded half away from zero to `hane` decimals, −15 to 20; a negative `hane` rounds to tens, hundreds…: `YUVARLA(1250; -2)` is 1300.  |
| `MUTLAK(sayı)`                    | The number without its sign.                                                                                                                     |
| `MİN(a; b; …)`, `MAK(a; b; …)`    | The smallest or largest of two or more numbers, texts or days.                                                                                   |
| `TOPLA(a; b; …)`                  | The sum of numbers and lists of numbers; for long sums, which `+` would nest too deep.                                                           |
| `UZUNLUK(metin)`                  | The number of Unicode code points after NFC: a composed letter counts once, an emoji joined from several (a family, a flag) counts each of them. |
| `İÇERİR(metin; aranan)`           | Whether the text contains the other, without regard to case by the Turkish rule.                                                                 |
| `BUGÜN()`                         | The company's today (the host passes it).                                                                                                        |
| `TARİH(yıl; ay; gün)`             | A day; `TARİH(2026; 2; 30)` is an issue, not 2 March.                                                                                            |
| `YIL(t)`, `AY(t)`, `GÜN(t)`       | The year, the month (1–12), the day of the month.                                                                                                |
| `GÜNEKLE(tarih; gün)`             | The day `gün` days later (earlier when negative).                                                                                                |
| `AYEKLE(tarih; ay)`               | The day `ay` months later, kept inside the month: `AYEKLE(TARİH(2026; 1; 31); 1)` is `TARİH(2026; 2; 28)`.                                       |
| `AYSONU(tarih)`                   | The last day of the day's month.                                                                                                                 |
| `GÜNFARKI(başlangıç; bitiş)`      | The days from the first day to the second; negative when the second comes first.                                                                 |
| `HAFTANINGÜNÜ(tarih)`             | The weekday, 1 for Monday to 7 for Sunday.                                                                                                       |

Every function but `EĞER`, `BOŞMU` and `EĞERBOŞSA` gives `boş` when one of its values is blank.
`BUILTIN_FUNCTIONS` lists them with their signatures and Turkish summaries for an editor's help.

## Numbers, scales and rounding

The host passes and gets back numbers the way a program stores them: as safe integers at a
declared scale. A variable `{ type: "number", scale: 2 }` with the value `123456` is 1.234,56
inside the formula; a result `{ type: "number", scale: 4 }` of 12,3456 comes back as `123456`.
Declare a `Kurus` with its currency's minor digits (2 for TRY, 0 for JPY, 3 for `HAS-G`), a
`Qty4` or a `Price4` with 4, a `Rate6` with 6, a `Pct2` with 2 and a `Ppm` with 4.

Inside, every number is exact: sums, products and quotients are fractions, so nothing is lost
on the way and `1 / 3 + 1 / 3 + 1 / 3` is exactly 1. The result is rounded **once**, half away
from zero (2,5 → 3, −2,5 → −3), to the result's scale, by `@handijitcom/decimal`. `YUVARLA`
rounds earlier, where a rule says so (a price rounded to whole kuruş before a discount is applied
to it). A result past the safe integer range at its scale is an `out-of-range` issue, never a
silently rounded double.

A percentage stored as a `Pct2` reads as the percentage itself: `2000` at scale 2 is 20, so a
rule writes `tutar * oran / 100`. A literal `%20` is already the fraction 0,2.

## `boş`: a value that is not there

A nullable variable may be `null`, which a formula reads as `boş`. The rules are those of a
spreadsheet's blank cell, made strict:

| Where                                      | `boş` gives                                |
| ------------------------------------------ | ------------------------------------------ |
| `+ - * /`, `&`, a minus sign, a function   | `boş` (but `EĞER`, `BOŞMU`, `EĞERBOŞSA`)   |
| `<`, `<=`, `>`, `>=`                       | `yanlış`                                   |
| `=`, `<>`                                  | a value of its own: `boş = boş` is `doğru` |
| `içinde`, on either side                   | `yanlış`                                   |
| `ve`, `veya`, `değil`, an `EĞER` condition | counts as `yanlış`                         |
| a list with a blank in it                  | `boş`                                      |
| the result                                 | `null`                                     |

So `tutar >= 1000` does not hold for a subject without an amount, and `EĞERBOŞSA(tutar; 0)`
reads a missing amount as zero where a rule wants that.

## API reference

### `compileFormula(source, options)`

Parses and checks a formula. Returns `{ ok: true, formula }` or `{ ok: false, issues }`; never
throws for a mistake in the formula.

| Option      | Type                                  | Description                                                                                                                                       |
| ----------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `result`    | `ScalarType`                          | Required. What the formula must give: `{ type: "boolean" }` for a condition, `{ type: "number", scale }`, `{ type: "text" }`, `{ type: "date" }`. |
| `variables` | `Record<string, VariableDeclaration>` | The variables, by the name formulas write. A declaration is a `ScalarType` or `{ type: "list", item: ScalarType }`, with `nullable?: boolean`.    |
| `functions` | `Record<string, FunctionDefinition>`  | The host's functions (see [a host function](#a-host-function)).                                                                                   |

The `formula` holds `source`, `result`, `variables` (the declared names it reads, in order of
appearance), `functions` (the functions it calls), `usesToday` (whether it calls `BUGÜN()`) and
its checked `program`. Compile once, evaluate any number of times; store the source text, not
the object. A syntax mistake stops the check at the first one; every other issue is reported
together, in the order of the text.

### `evaluateFormula(formula, values, options?)`

Evaluates a compiled formula. Returns `{ ok: true, value }` (`null` for `boş`) or
`{ ok: false, issue }` for what the values make of it: a division by zero, a day that does not
exist, a number too large. `values` holds the variables by declared name (other keys are
ignored); `options.today` is the company's today as `YYYY-MM-DD`, required when the formula
calls `BUGÜN()`. With a typed `result`, the value is typed: `boolean | null` for a condition.

### `compileFormulaSet(definitions, options?)`

Compiles named formulas that may read one another: `definitions` maps a name to
`{ source, result }`; `options` takes `variables` and `functions`. Every formula is checked with
the others as variables of their result types (nullable). Each cycle the search closes is an
issue, and so is the shortest ring of any formula on a cycle left unnamed, so every formula on a
cycle is named; listing every distinct cycle could take exponential time. Returns
`{ ok: true, set }`, where `set.order` is the evaluation order and `set.formulas` the compiled
formulas, or `{ ok: false, issues }`, each issue with the `formula` it is in, by the formulas'
definition order and within a formula in the order of its text, cycles among the other issues.
Neither search recurses: a chain of 20 000 formulas compiles in milliseconds.

### `evaluateFormulaSet(set, values, options?)`

Evaluates every formula in order. A number is rounded to its formula's scale before the next
formula reads it, so a total adds up exactly the values shown. Returns `{ ok: true, values }`
by name, or `{ ok: false, issue }` with the `formula` that failed first.

### `BUILTIN_FUNCTIONS`

The built-in functions as `{ name, signature, summary }`, in Turkish, frozen.

### `FORMULA_LIMITS`

`{ sourceLength: 10000, depth: 100, digits: 30, nameLength: 64, scale: 20 }`: the longest text,
the deepest nesting (parentheses, calls, lists, `değil`, minus signs and the chain a long run of
operators builds), the longest number, the longest name and the deepest scale.

### Types

`ScalarType`, `ListType`, `ValueType`, `VariableDeclaration`, `FunctionDefinition`,
`ParameterDeclaration`, `FunctionInfo`, `FormulaInput`, `FormulaScalarInput`, `FormulaOutput`,
`OutputOf`, `CompileOptions`, `CompileResult`, `FormulaEnvironment`, `Formula`, `FormulaProgram`,
`EvaluateOptions`, `EvaluationResult`, `FormulaValues`, `FormulaDefinition`, `FormulaSet`,
`CompileSetResult`, `EvaluationSetResult`, `FormulaIssue`, `FormulaIssueCode`, `FormulaSetIssue`.

## Guides

### An approval condition

A structured condition maps part by part, with the same answer for a subject without an
amount, a kind or an attribute:

| `Condition` part                           | Formula                                                  |
| ------------------------------------------ | -------------------------------------------------------- |
| `amountFrom: 100000`                       | `tutar >= 1000`                                          |
| `amountBelow: 500000`                      | `tutar < 5000`                                           |
| `kinds: ["fatura", "irsaliye"]`            | `tür içinde ["fatura"; "irsaliye"]`                      |
| `requesterRoles: ["muhasebe", "yönetici"]` | `"muhasebe" içinde roller veya "yönetici" içinde roller` |
| `attributes: { depo: ["A", "B"] }`         | `depo içinde ["A"; "B"]`                                 |
| every part                                 | joined by `ve`; an empty condition is `doğru`            |

```ts
const onay = compileFormula(
  'tutar >= 1000 ve tutar < 5000 ve "muhasebe" içinde roller',
  {
    variables: {
      tutar: { type: "number", scale: 2, nullable: true }, // amountBase, TRY kuruş
      tür: { type: "text", nullable: true },
      roller: { type: "list", item: { type: "text" } },
    },
    result: { type: "boolean" },
  }
);
```

Every text comparison here ignores case by the Turkish rule: `tür içinde ["fatura"]` matches
the kind `"Fatura"`.

### A reminder condition

```ts
const reminder = compileFormula(
  "GÜNFARKI(BUGÜN(); vade) <= 3 ve değil ödendi",
  {
    variables: { vade: { type: "date" }, ödendi: { type: "boolean" } },
    result: { type: "boolean" },
  }
);
// evaluateFormula(reminder.formula, { vade: "2026-11-14", ödendi: false }, { today: "2026-11-12" })
// → { ok: true, value: true }
```

### A price and a commission rule

```ts
const price = compileFormula("YUVARLA(liste_fiyatı * (1 - iskonto / 100); 2)", {
  variables: {
    liste_fiyatı: { type: "number", scale: 4 }, // Price4
    iskonto: { type: "number", scale: 2 }, // Pct2: 1250 is %12,5
  },
  result: { type: "number", scale: 4 },
});
// liste_fiyatı 1234500 (123,45 TL), iskonto 1250 → 1080200 (108,02 TL)

const commission = compileFormula(
  "EĞER(ciro >= 100000; ciro * %3; ciro * %2)",
  {
    variables: { ciro: { type: "number", scale: 2 } },
    result: { type: "number", scale: 2 },
  }
);
// ciro 20000000 (200.000,00 TL) → 600000 (6.000,00 TL)
```

### A quotation's calculation template

```ts
import { compileFormulaSet, evaluateFormulaSet } from "@handijitcom/formula";

const money = { type: "number", scale: 2 } as const;
const template = compileFormulaSet(
  {
    toplam: { source: "ara_toplam + kdv", result: money },
    kdv: { source: "ara_toplam * kdv_oranı / 100", result: money },
    ara_toplam: { source: "miktar * birim_fiyat", result: money },
  },
  {
    variables: {
      miktar: { type: "number", scale: 4 },
      birim_fiyat: { type: "number", scale: 4 },
      kdv_oranı: { type: "number", scale: 2 },
    },
  }
);
// template.set.order → ["ara_toplam", "kdv", "toplam"]
// evaluateFormulaSet(template.set, { miktar: 25000, birim_fiyat: 123456, kdv_oranı: 2000 })
// → { ok: true, values: { ara_toplam: 3086, kdv: 617, toplam: 3703 } }
```

`kdv` is computed from the rounded 30,86 TL, as the document shows it, and the total is
30,86 + 6,17. A formula that reads itself, or a ring of them, is a `cycle` issue naming the
ring: `Formüller birbirine dayanıyor: a → b → a.`

### A host function

A function the language does not have, such as working days, comes from the host. Its
parameters and result are declared like variables; a number argument arrives as a safe integer
rounded to the parameter's scale, a day as `YYYY-MM-DD`. A blank argument skips the call and
gives `boş`, unless the parameter is `nullable`. What the function throws is not caught; what it
returns is checked against its result type.

```ts
const functions = {
  İŞGÜNÜEKLE: {
    parameters: [{ type: "date" }, { type: "number", scale: 0 }],
    result: { type: "date" },
    summary: "Tarihe resmî tatilleri atlayarak iş günü ekler.",
    evaluate: ([day, count]) => addWorkdays(day as string, count as number), // the host's calendar
  },
} as const;
compileFormula("İŞGÜNÜEKLE(BUGÜN(); 5)", {
  functions,
  result: { type: "date" },
});
```

A host function cannot take the name of a built-in one; a variable and a function may share a
name, since a call has parentheses.

### A formula editor

Show each issue's `message` under the input and underline `start` to `end` (string indexes of
the text, the same as a textarea's selection). An issue at the end of the text has
`start === end === source.length`. `BUILTIN_FUNCTIONS` fills a help panel, the declared
variables the completion list; `FORMULA_LIMITS.sourceLength` is the input's `maxlength`.

## Issues

| Code                   | When                                                                                                                                                                         |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `empty`                | The text is empty or blank.                                                                                                                                                  |
| `too-long`             | More than 10 000 characters.                                                                                                                                                 |
| `too-deep`             | More than 100 levels of nesting or of an operator chain.                                                                                                                     |
| `unexpected-character` | A character the language does not use; `==`, `!=`, `,` between values, single and curly quotes and invisible characters get messages of their own.                           |
| `unterminated-text`    | A text without its closing quote.                                                                                                                                            |
| `invalid-number`       | A decimal point, a comma without digits, a number joined to a name or a digit, more than 30 digits, `%` without a number.                                                    |
| `unexpected-token`     | Something where it cannot stand, or a name longer than 64 characters.                                                                                                        |
| `unexpected-end`       | The text stops halfway, or a parenthesis or a list is not closed.                                                                                                            |
| `chained-comparison`   | `a < b < c`.                                                                                                                                                                 |
| `unknown-name`         | A name that is not declared (with the nearest one), or a function without parentheses.                                                                                       |
| `unknown-function`     | A function that does not exist (with the nearest one), or a variable with parentheses.                                                                                       |
| `argument-count`       | A call with the wrong number of values.                                                                                                                                      |
| `type-mismatch`        | An operator, a function or a list given a value of the wrong type.                                                                                                           |
| `result-type`          | The formula gives another type than the host asked for.                                                                                                                      |
| `cycle`                | Formulas of a set read one another in a ring.                                                                                                                                |
| `division-by-zero`     | Evaluation: a divisor is zero.                                                                                                                                               |
| `out-of-range`         | Evaluation: a result or an argument past the safe integer range, a number past the precision limit, `YUVARLA`'s places outside −15 to 20, a day outside the years 1 to 9999. |
| `not-integer`          | Evaluation: a function wanted a whole number (places, days, months, a date's parts).                                                                                         |
| `invalid-date`         | Evaluation: `TARİH` of a day that does not exist.                                                                                                                            |

## Errors

The host's own mistakes throw, with a message that names the place and the fix:

- `TypeError`: options or a declaration that is malformed (a hole in a host function's
  parameters included); a name that cannot be written in a formula (a keyword, a space, a
  leading digit) or two names that fold alike (`yaş` and `YAS`); a host function named like a
  built-in one; a value missing or of the wrong type (`1.5` for a number, `"12.11.2026"` for a
  day, a hole in a list); `today` missing for a formula that calls `BUGÜN()`, or not a real day;
  a host function's result of the wrong type; something passed as a formula that
  `compileFormula` did not make.
- `RangeError`: a scale outside 0 to 20.

## Security

- Text never becomes code: the package has its own parser, and the build check fails on `eval`,
  the `Function` constructor or a dynamic `import(` in the bundle; a test holds the source to
  the same.
- A formula reads only the variables the host declares, by `Object.hasOwn`, never a prototype's
  property; names live in `Map`s, so `__proto__`, `constructor` and `toString` are just names,
  for variables, host functions and the formulas of a set alike.
- Every resource is bounded: the text's length, the nesting, a number's digits and every
  intermediate number's size (2^512), so a hostile formula costs at most milliseconds. The
  "did you mean" search looks only near the diagonal of the edit table and asks once per unknown
  name, so a formula full of unknown names against a thousand variables stays fast; the cycle
  search of a set is linear in its size.
- Declarations are copied and frozen at compile time; a compiled formula cannot be changed by
  later edits on the host's side. A host function gets its arguments frozen.

## Bundle size

Measured by `npm run size` on the unminified builds (Node 26):

| File              | Raw      | Gzip     | Brotli   |
| ----------------- | -------- | -------- | -------- |
| `build/index.mjs` | 94.26 kB | 24.72 kB | 21.26 kB |
| `build/index.cjs` | 94.39 kB | 24.73 kB | 21.29 kB |

The gzip budget is 27 kB; `npm run verify` fails past it. The package has no module-level state
and declares `"sideEffects": false`.

| Use        | Entry                                                                       |
| ---------- | --------------------------------------------------------------------------- |
| ES module  | `import { compileFormula } from "@handijitcom/formula"` → `build/index.mjs` |
| CommonJS   | `require("@handijitcom/formula")` → `build/index.cjs`                       |
| TypeScript | `build/index.d.mts` (ES module) and `build/index.d.ts` (CommonJS)           |

The one entry is pure: it loads in Electron's main process, a renderer, a worker and Node.

## TypeScript

`compileFormula` keeps the literal result type you pass, and `evaluateFormula` types the value
from it: `{ result: { type: "boolean" } }` gives `boolean | null`, a number result
`number | null`, text and days `string | null`.

## FAQ

**Why a comma for decimals and `;` between values?** Because that is how Turkish users write
numbers and how Turkish spreadsheets separate arguments. `MAK(1,2)` is one value, 1,2, and MAK
then asks for at least two.

**Why are the function names Turkish?** The users who write the rules are Turkish. They can be
typed without Turkish letters (`EGER`, `GUNEKLE`).

**Why no `AŞAĞIYUVARLA` and `YUKARIYUVARLA` yet?** Rounding has one owner,
`@handijitcom/decimal`, which has half-away-from-zero and half-even only. The two functions come
when it has a round-down mode.

**Can a formula loop or call itself?** No. There are no loops, and a formula of a set that
reads itself, directly or through others, is a `cycle` issue.

**Is a compiled formula serialisable?** Store the source text and compile it again on load;
compiling is fast, and the check then runs against the declarations of the day.

## Migrating from @handijit/formula

`@handijit/formula` 0.1.6 had the same exports, signatures and declarations. Change the import
and the peers:

| `@handijit/formula` 0.1.6                                                                          | `@handijitcom/formula` 1.0.0                                                                                                           |
| -------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `import { compileFormula, … } from "@handijit/formula"`                                            | `import { compileFormula, … } from "@handijitcom/formula"`                                                                             |
| Peers `@handijit/decimal` ^0.1.1, `@handijit/tr` ^1.1.0                                            | Peers `@handijitcom/decimal` ^1.0.0, `@handijitcom/date` ^1.0.0, `@handijitcom/tr` ^1.1.0                                              |
| `compileFormula`'s issues: a part's own issue after those of its parts                             | In the order of the text, as documented (a set's issues were already)                                                                  |
| A host function's `parameters` with a hole compiled; the call then crashed                         | A `TypeError` at compile time naming the parameter                                                                                     |
| Text order by tr 1.1's own table: ASCII punctuation by code point, other symbols after the letters | `compareTr` (`Intl.Collator("tr")`): the same for Turkish letters, digits and spaces; punctuation and symbols in the collation's order |
| A name folded with tr 1.1's `foldText`: the marks U+0300–U+036F dropped                            | `foldTurkish`: every combining mark dropped, so `tu᷄tar` is `tutar` too                                                                 |
| `12٣` spanned `12`; `12𝐀` was an unexpected token                                                  | Both an `invalid-number` spanning the number and what it runs into                                                                     |

A comparison of the 0.1.6 build with this one on 70,000 random formulas (with mistakes
inserted), 60,000 random formula sets (cycles included) and 906 edge cases found no other
difference, value for value, issue for issue and error for error.

## Contributing

```sh
npm install
npm run verify       # lint + Prettier, typecheck, tests with coverage, build, build checks, size, publint + attw, tarball smoke test
npm run test:smoke   # the smoke test alone: installs the packed tarball and the peers in a temporary project (needs the network)
```

The ESLint, Prettier, TypeScript and Vitest settings come from
[`@handijitcom/config`](https://github.com/handijit/config)'s library presets. CI runs the gate
on Node 24 (the engines floor) and 26 (the Active LTS).

The 250 tests run in Node; coverage must stay at 100 %. The language has a test file per part
(`lexer`, `parser`, `checker`, `arithmetic`, `evaluate`, the function families, host functions,
declarations, formula sets), `security.test.ts` holds the hostile inputs, `index.test.ts` the
exports, `types.test.ts` the type surface, `regression.test.ts` the fixed bugs and
`readme.test.ts` the examples of this README. `scripts/verify-build.mjs` checks that the built
entry imports only its peers and holds no `eval`, that ES modules and CommonJS export the same
names, and that every path `package.json` promises exists.

## Releasing

1. Add the version's section to `CHANGELOG.md`.
2. Bump `version` in `package.json`.
3. Push to `master`. The publish workflow runs every gate and the tarball smoke test, publishes
   with provenance using the repository's npm token (`NPM_ACCESS_TOKEN`), tags `v<version>` and
   creates the GitHub Release from the changelog section. A push without a version bump publishes
   nothing.

## License

MIT © Han Dijit
