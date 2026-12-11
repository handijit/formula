import type { EvaluateOptions } from "../types/formula";
import type { VariableEntry } from "../types/program";
import { describe, isRecord } from "./describe.helper";
import { readValue } from "./host-values.helper";
import type { RuntimeValue } from "./runtime.helper";
import { isCalendarDay } from "./calendar.helper";

/** The host's values object, checked to be one. */
const valuesRecord = (
  values: unknown,
  caller: string
): Readonly<Record<string, unknown>> => {
  if (!isRecord(values)) {
    throw new TypeError(
      `${caller}: values must be an object keyed by variable name, received ${describe(values)}`
    );
  }
  return values;
};

/** Reads a declared variable's value from `values`; a missing or mistyped one is a TypeError. */
const readVariable = (
  values: Readonly<Record<string, unknown>>,
  entry: VariableEntry,
  caller: string
): RuntimeValue => {
  if (!Object.hasOwn(values, entry.name)) {
    throw new TypeError(
      `${caller}: no value for the variable "${entry.name}", which the formula reads`
    );
  }
  return readValue(
    values[entry.name],
    entry.declaration,
    entry.declaration.nullable === true,
    `the variable "${entry.name}"`
  );
};

/** Today from the options, checked; `required` when a formula to evaluate calls `BUGÜN()`. */
const readToday = (
  options: unknown,
  required: boolean,
  caller: string
): string => {
  if (!isRecord(options)) {
    throw new TypeError(
      `${caller}: options must be an object, received ${describe(options)}`
    );
  }
  const { today } = options as EvaluateOptions;
  if (today !== undefined && !isCalendarDay(today)) {
    throw new TypeError(
      `${caller}: today must be a calendar day like "2026-11-12", received ${describe(today)}`
    );
  }
  if (today === undefined && required) {
    throw new TypeError(
      `${caller}: the formula calls BUGÜN(), so options.today is required`
    );
  }
  // Read only by BUGÜN(), so only when it was required and is there.
  return today as string;
};

export { readToday, readVariable, valuesRecord };
