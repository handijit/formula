import { describe, expect, test } from "vitest";

import * as api from "../lib/index";

const EXPECTED_FUNCTIONS = [
  "compileFormula",
  "compileFormulaSet",
  "evaluateFormula",
  "evaluateFormulaSet",
] as const;
const EXPECTED_CONSTANTS = ["BUILTIN_FUNCTIONS", "FORMULA_LIMITS"] as const;

describe("public entry point", () => {
  test("should expose every documented function", () => {
    for (const name of EXPECTED_FUNCTIONS) {
      expect(typeof api[name]).toBe("function");
    }
  });

  test("should expose the constants frozen", () => {
    for (const name of EXPECTED_CONSTANTS) {
      expect(Object.isFrozen(api[name])).toBe(true);
    }
  });

  test("should expose exactly the documented surface", () => {
    expect(Object.keys(api).sort()).toEqual(
      [...EXPECTED_FUNCTIONS, ...EXPECTED_CONSTANTS].sort()
    );
  });

  test("should work through the barrel", () => {
    const outcome = api.compileFormula(
      'tutar >= 1000 ve tür içinde ["fatura"]',
      {
        variables: {
          tutar: { type: "number", scale: 2, nullable: true },
          tür: { type: "text" },
        },
        result: { type: "boolean" },
      }
    );
    if (!outcome.ok) expect.fail(JSON.stringify(outcome.issues));
    expect(
      api.evaluateFormula(outcome.formula, { tutar: 150_000, tür: "FATURA" })
    ).toEqual({ ok: true, value: true });

    const set = api.compileFormulaSet({
      b: { source: "a * 2", result: { type: "number", scale: 0 } },
      a: { source: "%50 * 4", result: { type: "number", scale: 0 } },
    });
    if (!set.ok) expect.fail(JSON.stringify(set.issues));
    expect(api.evaluateFormulaSet(set.set, {})).toEqual({
      ok: true,
      values: { a: 2, b: 4 },
    });
    expect(api.BUILTIN_FUNCTIONS).toHaveLength(20);
    expect(api.FORMULA_LIMITS.depth).toBe(100);
  });
});
