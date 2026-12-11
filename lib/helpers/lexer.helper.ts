import { fromDigits, multiply } from "./rational.helper";
import type { Rational } from "./rational.helper";
import { MAX_DIGITS, MAX_NAME_LENGTH } from "../constants/limits.constants";
import { TEXTS } from "../constants/texts.constants";
import { fail } from "./issue.helper";
import { foldName } from "./names.helper";

// Turns a formula's text into tokens. Turkish conventions: a decimal comma (12,5), `;` between
// the values of a function or a list, `%20` for a percentage, text in double quotes with `""`
// for a quote inside. Each mistake people make often (a decimal point, `==`, a comma between
// arguments, curly quotes) gets a message of its own.

type Punctuation =
  | "("
  | ")"
  | "["
  | "]"
  | ";"
  | "+"
  | "-"
  | "*"
  | "/"
  | "&"
  | "="
  | "<>"
  | "<"
  | "<="
  | ">"
  | ">=";

type Token =
  | {
      readonly type: "number";
      readonly value: Rational;
      readonly start: number;
      readonly end: number;
    }
  | {
      readonly type: "text";
      readonly value: string;
      readonly start: number;
      readonly end: number;
    }
  | {
      readonly type: "name";
      readonly name: string;
      readonly key: string;
      readonly start: number;
      readonly end: number;
    }
  | {
      readonly type: "punctuation";
      readonly value: Punctuation;
      readonly start: number;
      readonly end: number;
    }
  | { readonly type: "end"; readonly start: number; readonly end: number };

const WHITESPACE = /\s/u;
const DIGITS = /[0-9]+/y;
const DIGIT = /[0-9]/;
const NAME = /[\p{L}_][\p{L}\p{M}\p{N}_]*(?:\.[\p{L}_][\p{L}\p{M}\p{N}_]*)*/uy;
// A whole code point, so that a letter or digit outside the BMP (𝐀) is caught as one.
const JOINED = /[\p{L}\p{N}_]/uy;
const TWO_CHARACTER: readonly Punctuation[] = ["<>", "<=", ">="];
const ONE_CHARACTER: readonly Punctuation[] = [
  "(",
  ")",
  "[",
  "]",
  ";",
  "+",
  "-",
  "*",
  "/",
  "&",
  "=",
  "<",
  ">",
];
const CURLY_QUOTES = new Set(["“", "”", "„", "«", "»"]);
const SINGLE_QUOTES = new Set(["'", "‘", "’"]);
// Control and format characters (a zero-width space pasted from a web page) cannot be seen in
// a message, so they are named by their code point.
const INVISIBLE = /^[\p{Cc}\p{Cf}]$/u;
const ONE_HUNDREDTH = fromDigits("1", 2);

const matchAt = (pattern: RegExp, source: string, index: number): string => {
  pattern.lastIndex = index;
  return pattern.exec(source)?.[0] ?? "";
};

const readNumber = (
  source: string,
  start: number
): { value: Rational; end: number } => {
  const whole = matchAt(DIGITS, source, start);
  let end = start + whole.length;
  let fraction = "";
  if (source[end] === ",") {
    fraction = matchAt(DIGITS, source, end + 1);
    if (fraction === "") fail("invalid-number", TEXTS.dangling(), end, end + 1);
    end += 1 + fraction.length;
  }
  if (source[end] === "." && DIGIT.test(source[end + 1] ?? "")) {
    const after = matchAt(DIGITS, source, end + 1);
    fail("invalid-number", TEXTS.decimalPoint(), start, end + 1 + after.length);
  }
  const joined = matchAt(JOINED, source, end);
  if (joined !== "") {
    // The name it runs into, or the one character when that cannot start a name (a digit like ٣).
    const name = matchAt(NAME, source, end);
    fail(
      "invalid-number",
      TEXTS.numberAndName(),
      start,
      end + Math.max(name.length, joined.length)
    );
  }
  if (whole.length + fraction.length > MAX_DIGITS) {
    fail("invalid-number", TEXTS.numberTooLong(MAX_DIGITS), start, end);
  }
  return { value: fromDigits(whole + fraction, fraction.length), end };
};

const readText = (
  source: string,
  start: number
): { value: string; end: number } => {
  let value = "";
  let index = start + 1;
  for (;;) {
    const close = source.indexOf('"', index);
    if (close < 0) {
      fail("unterminated-text", TEXTS.unterminatedText(), start, source.length);
    }
    value += source.slice(index, close);
    if (source[close + 1] !== '"') return { value, end: close + 1 };
    value += '"';
    index = close + 2;
  }
};

/** The tokens of `source`, ending with an `end` token; stops at the first mistake. */
const tokenize = (source: string): Token[] => {
  const tokens: Token[] = [];
  let index = 0;
  while (index < source.length) {
    const character = source[index] as string;
    if (WHITESPACE.test(character)) {
      index += 1;
      continue;
    }
    const start = index;
    if (DIGIT.test(character)) {
      const { value, end } = readNumber(source, start);
      tokens.push({ type: "number", value, start, end });
      index = end;
      continue;
    }
    if (character === "%") {
      if (!DIGIT.test(source[start + 1] ?? "")) {
        fail("invalid-number", TEXTS.percent(), start, start + 1);
      }
      const { value, end } = readNumber(source, start + 1);
      tokens.push({
        type: "number",
        value: multiply(value, ONE_HUNDREDTH),
        start,
        end,
      });
      index = end;
      continue;
    }
    if (character === '"') {
      const { value, end } = readText(source, start);
      tokens.push({ type: "text", value, start, end });
      index = end;
      continue;
    }
    const name = matchAt(NAME, source, start);
    if (name !== "") {
      const end = start + name.length;
      if (name.length > MAX_NAME_LENGTH) {
        fail(
          "unexpected-token",
          TEXTS.nameTooLong(MAX_NAME_LENGTH),
          start,
          end
        );
      }
      tokens.push({ type: "name", name, key: foldName(name), start, end });
      index = end;
      continue;
    }
    const pair = source.slice(start, start + 2);
    if (pair === "==") {
      fail("unexpected-character", TEXTS.doubleEquals(), start, start + 2);
    }
    if (pair === "!=") {
      fail("unexpected-character", TEXTS.notEquals(), start, start + 2);
    }
    const punctuation =
      TWO_CHARACTER.find((candidate) => candidate === pair) ??
      ONE_CHARACTER.find((candidate) => candidate === character);
    if (punctuation !== undefined) {
      const end = start + punctuation.length;
      tokens.push({ type: "punctuation", value: punctuation, start, end });
      index = end;
      continue;
    }
    // A whole code point, so that a character outside the BMP is quoted and spanned intact.
    const symbol = String.fromCodePoint(source.codePointAt(start) as number);
    const end = start + symbol.length;
    if (symbol === ",")
      fail("unexpected-character", TEXTS.argumentComma(), start, end);
    if (SINGLE_QUOTES.has(symbol)) {
      fail("unexpected-character", TEXTS.singleQuote(), start, end);
    }
    if (CURLY_QUOTES.has(symbol)) {
      fail("unexpected-character", TEXTS.smartQuote(), start, end);
    }
    if (INVISIBLE.test(symbol)) {
      const codePoint = (symbol.codePointAt(0) as number)
        .toString(16)
        .toUpperCase();
      fail(
        "unexpected-character",
        TEXTS.invisibleCharacter(codePoint.padStart(4, "0")),
        start,
        end
      );
    }
    fail("unexpected-character", TEXTS.unexpectedCharacter(symbol), start, end);
  }
  tokens.push({ type: "end", start: source.length, end: source.length });
  return tokens;
};

export type { Punctuation, Token };
export { tokenize };
