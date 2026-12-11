/** A value as a programmer's error message shows it: short, and never the whole of a big one. */
const describe = (value: unknown): string => {
  if (value === null) return "null";
  if (Array.isArray(value)) return "an array";
  if (typeof value === "string") {
    return value.length > 40
      ? `a string of ${String(value.length)} characters`
      : JSON.stringify(value);
  }
  if (typeof value === "number" || typeof value === "boolean")
    return String(value);
  return typeof value;
};

/** Whether `value` is an object that is neither null nor an array. */
const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export { describe, isRecord };
