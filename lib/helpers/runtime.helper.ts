import { compareTr, toLowerTr } from "@handijitcom/tr";

import {
  compare as compareNumbers,
  equals as equalNumbers,
} from "./rational.helper";
import type { Rational } from "./rational.helper";

// The values the evaluator works with. The checker has already proved every type, so a value's
// shape tells what it is: a number is an exact fraction, a day is wrapped so that it is not taken
// for text, a list is an array, and `boş` is null.

/** A calendar day, `YYYY-MM-DD`. */
type Day = { readonly day: string };

type RuntimeScalar = Rational | string | boolean | Day;

type RuntimeValue = RuntimeScalar | readonly RuntimeScalar[] | null;

const isDay = (value: RuntimeScalar): value is Day =>
  typeof value === "object" && Object.hasOwn(value, "day");

/** Text as it is compared: composed, then lower case by the Turkish rule. */
const textKey = (text: string): string => toLowerTr(text.normalize("NFC"));

/** Whether two values of one type are equal: text without regard to case. */
const equalValues = (left: RuntimeScalar, right: RuntimeScalar): boolean => {
  if (typeof left === "string")
    return textKey(left) === textKey(right as string);
  if (typeof left === "boolean") return left === right;
  if (isDay(left)) return left.day === (right as Day).day;
  return equalNumbers(left, right as Rational);
};

/**
 * Text in Turkish alphabetical order, without regard to case. 0 exactly when `equalValues` holds:
 * the collation calls some different texts equal (a zero-width space is ignorable), and those are
 * ordered by their UTF-16 code units, so that `<=` and `>=` together still mean `=`.
 */
const compareText = (left: string, right: string): number => {
  const leftKey = textKey(left);
  const rightKey = textKey(right);
  if (leftKey === rightKey) return 0;
  const order = Math.sign(compareTr(leftKey, rightKey));
  if (order !== 0) return order;
  return leftKey < rightKey ? -1 : 1;
};

/**
 * -1, 0 or 1 for two values of one ordered type: numbers by size, days by date, text in Turkish
 * alphabetical order without regard to case (so that it agrees with `equalValues`).
 */
const compareValues = (left: RuntimeScalar, right: RuntimeScalar): number => {
  if (typeof left === "string") return compareText(left, right as string);
  if (isDay(left)) {
    const other = (right as Day).day;
    if (left.day === other) return 0;
    return left.day < other ? -1 : 1;
  }
  return compareNumbers(left as Rational, right as Rational);
};

export type { Day, RuntimeScalar, RuntimeValue };
export { compareValues, equalValues, isDay, textKey };
