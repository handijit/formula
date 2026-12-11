import type { RuntimeScalar, RuntimeValue } from "./runtime.helper";
import { isCalendarDay } from "./calendar.helper";
import { fromScaled } from "./rational.helper";
import type { ScalarType, ValueType } from "../types/values";
import { describe } from "./describe.helper";

// A value from the host, checked against its declaration and turned into the evaluator's form:
// a number from its scaled integer, a day wrapped. A value that does not match is the host's
// mistake, not the formula's, so it is a TypeError and not an issue.

const expectation = (type: ScalarType): string => {
  switch (type.type) {
    case "number":
      return `a safe integer (a number at scale ${String(type.scale)})`;
    case "text":
      return "a string";
    case "boolean":
      return "a boolean";
    case "date":
      return 'a calendar day like "2026-11-12"';
  }
};

const readScalar = (
  value: unknown,
  type: ScalarType,
  where: string
): RuntimeScalar => {
  switch (type.type) {
    case "number":
      if (typeof value === "number" && Number.isSafeInteger(value))
        return fromScaled(value, type.scale);
      break;
    case "text":
      if (typeof value === "string") return value;
      break;
    case "boolean":
      if (typeof value === "boolean") return value;
      break;
    case "date":
      if (isCalendarDay(value)) return { day: value };
      break;
  }
  throw new TypeError(
    `formula: ${where} must be ${expectation(type)}, received ${describe(value)}`
  );
};

/** The evaluator's form of `value`, which must be of `type`, or `null` where allowed. */
const readValue = (
  value: unknown,
  type: ValueType,
  nullable: boolean,
  where: string
): RuntimeValue => {
  if (value === null && nullable) return null;
  if (type.type !== "list") return readScalar(value, type, where);
  if (!Array.isArray(value)) {
    throw new TypeError(
      `formula: ${where} must be an array of ${expectation(type.item)}s, received ${describe(value)}`
    );
  }
  const items = value as readonly unknown[];
  // Array.from visits a hole of a sparse array as undefined, which then fails the check.
  return Object.freeze(
    Array.from({ length: items.length }, (_, index) =>
      readScalar(items[index], type.item, `item ${String(index)} of ${where}`)
    )
  );
};

export { readValue };
