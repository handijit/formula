import type { ScalarType, ValueType } from "../types/values";
import { MAX_SCALE } from "../constants/limits.constants";
import { describe, isRecord } from "./describe.helper";

// The host's type declarations, checked once at compile time and copied, frozen, so that the
// compiled formula never sees a later change to the host's objects.

const SCALAR_TYPES: ReadonlySet<unknown> = new Set([
  "number",
  "text",
  "boolean",
  "date",
]);

/** A checked copy of a scalar type; `where` names it in the error. */
const readScalarType = (value: unknown, where: string): ScalarType => {
  if (!isRecord(value) || !SCALAR_TYPES.has(value.type)) {
    throw new TypeError(
      `formula: ${where} must be { type: "number", scale } or { type: "text" | "boolean" | "date" }, received ${describe(isRecord(value) ? value.type : value)}`
    );
  }
  if (value.type !== "number")
    return Object.freeze({ type: value.type as "text" | "boolean" | "date" });
  const { scale } = value;
  if (typeof scale !== "number" || !Number.isInteger(scale)) {
    throw new TypeError(
      `formula: ${where} is a number and needs a whole scale, received ${describe(scale)}`
    );
  }
  if (scale < 0 || scale > MAX_SCALE) {
    throw new RangeError(
      `formula: ${where} has scale ${String(scale)}; a scale is 0 to ${String(MAX_SCALE)} digits`
    );
  }
  return Object.freeze({ type: "number", scale });
};

/** A checked copy of a scalar or list type. */
const readValueType = (value: unknown, where: string): ValueType => {
  if (isRecord(value) && value.type === "list") {
    return Object.freeze({
      type: "list",
      item: readScalarType(value.item, `the items of ${where}`),
    });
  }
  return readScalarType(value, where);
};

/** The `nullable` flag: absent is false, anything but a boolean is a mistake. */
const readNullable = (value: unknown, where: string): boolean => {
  if (value === undefined) return false;
  if (typeof value !== "boolean") {
    throw new TypeError(
      `formula: nullable of ${where} must be a boolean, received ${describe(value)}`
    );
  }
  return value;
};

export { readNullable, readScalarType, readValueType };
