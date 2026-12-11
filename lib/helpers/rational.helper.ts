import { divideRounded } from "@handijitcom/decimal";

// A formula's number: an exact fraction of two BigInts, always in lowest terms with a positive
// denominator, so equal numbers have equal parts. Sums, products and quotients stay exact; the
// one rounding (half away from zero, once, on the result) is @handijitcom/decimal's
// `divideRounded`, at the boundary where a number leaves the formula.

type Rational = { readonly numerator: bigint; readonly denominator: bigint };

/**
 * The largest magnitude a part may reach. Far past any amount a program stores, and small
 * enough that a hostile formula cannot make one evaluation slow.
 */
const PART_LIMIT = 1n << 512n;

/** Thrown when a part outgrows `PART_LIMIT`; the evaluator turns it into an issue. */
class PrecisionExceeded extends Error {
  constructor() {
    super("formula: a number outgrew the precision limit");
    this.name = "PrecisionExceeded";
  }
}

const magnitude = (value: bigint): bigint => (value < 0n ? -value : value);

const greatestCommonDivisor = (left: bigint, right: bigint): bigint => {
  let a = magnitude(left);
  let b = magnitude(right);
  while (b !== 0n) [a, b] = [b, a % b];
  return a;
};

/** The fraction in lowest terms; the denominator must not be zero. */
const reduce = (numerator: bigint, denominator: bigint): Rational => {
  const sign = denominator < 0n ? -1n : 1n;
  const divisor = greatestCommonDivisor(numerator, denominator);
  const top = (sign * numerator) / divisor;
  const bottom = (sign * denominator) / divisor;
  if (magnitude(top) >= PART_LIMIT || bottom >= PART_LIMIT) {
    throw new PrecisionExceeded();
  }
  return { numerator: top, denominator: bottom };
};

const ZERO: Rational = { numerator: 0n, denominator: 1n };

const pow10 = (exponent: number): bigint => 10n ** BigInt(exponent);

/** A stored scaled integer as the number it stands for: `123456` at scale 2 is 1234,56. */
const fromScaled = (value: number, scale: number): Rational =>
  reduce(BigInt(value), pow10(scale));

/** Decimal digits with `fractionDigits` of them after the comma: `"125"`, 1 is 12,5. */
const fromDigits = (digits: string, fractionDigits: number): Rational =>
  reduce(BigInt(digits), pow10(fractionDigits));

const add = (left: Rational, right: Rational): Rational =>
  reduce(
    left.numerator * right.denominator + right.numerator * left.denominator,
    left.denominator * right.denominator
  );

const negate = (value: Rational): Rational => ({
  numerator: -value.numerator,
  denominator: value.denominator,
});

const subtract = (left: Rational, right: Rational): Rational =>
  add(left, negate(right));

const multiply = (left: Rational, right: Rational): Rational =>
  reduce(
    left.numerator * right.numerator,
    left.denominator * right.denominator
  );

/** The quotient; the caller has made sure `right` is not zero. */
const divide = (left: Rational, right: Rational): Rational =>
  reduce(
    left.numerator * right.denominator,
    left.denominator * right.numerator
  );

const isZero = (value: Rational): boolean => value.numerator === 0n;

const isInteger = (value: Rational): boolean => value.denominator === 1n;

/** -1, 0 or 1 as `left` is below, equal to or above `right`. */
const compare = (left: Rational, right: Rational): number => {
  const difference =
    left.numerator * right.denominator - right.numerator * left.denominator;
  if (difference === 0n) return 0;
  return difference < 0n ? -1 : 1;
};

const equals = (left: Rational, right: Rational): boolean =>
  left.numerator === right.numerator && left.denominator === right.denominator;

/**
 * The number rounded half away from zero to `places` decimal digits, negative places rounding
 * to tens, hundreds and so on, as the integer count of `10^-places` units.
 */
const roundedUnits = (value: Rational, places: number): bigint =>
  places >= 0
    ? divideRounded(value.numerator * pow10(places), value.denominator)
    : divideRounded(value.numerator, value.denominator * pow10(-places));

/** The number rounded half away from zero to `places` decimal digits, still a number. */
const round = (value: Rational, places: number): Rational =>
  places >= 0
    ? reduce(roundedUnits(value, places), pow10(places))
    : reduce(roundedUnits(value, places) * pow10(-places), 1n);

export type { Rational };
export {
  add,
  compare,
  divide,
  equals,
  fromDigits,
  fromScaled,
  isInteger,
  isZero,
  multiply,
  negate,
  PrecisionExceeded,
  round,
  roundedUnits,
  subtract,
  ZERO,
};
