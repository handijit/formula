import { describe, expect, test } from "vitest";

import compileFormula from "../lib/modules/compile-formula";
import compileFormulaSet from "../lib/modules/compile-formula-set";
import type { FormulaEnvironment } from "../lib/types/formula";
import { issueOf, issuesOf, number } from "./support/formula";

const elapsed = (work: () => unknown): number => {
  const started = performance.now();
  work();
  return performance.now() - started;
};

describe("1.0.0 (previously @handijit/formula 0.1.6)", () => {
  test("compileFormula gave a call's own issue after those of its arguments, out of text order", () => {
    // 0.1.6: unknown-name at 4, unknown-function at 0, unknown-name at 17, argument-count at 9.
    expect(
      issuesOf("FOO(x) + YUVARLA(y)", number(0)).map(({ start }) => start)
    ).toEqual([0, 4, 9, 17]);
    expect(
      issuesOf("değil-sayi", number(2), { variables: { sayi: number(0) } }).map(
        ({ code }) => code
      )
    ).toEqual(["result-type", "type-mismatch"]);
  });

  test("a host function's sparse parameter list compiled, and its call crashed", () => {
    // 0.1.6: the hole was skipped by the check, so H(1; "x"; 3) compiled and evaluating it threw
    // "Cannot read properties of undefined (reading 'type')".
    const number2 = number(2);
    // eslint-disable-next-line no-sparse-arrays -- the hole is the point
    const parameters = [number2, , number2] as never;
    const functions = { H: { parameters, result: number2, evaluate: () => 1 } };
    expect(() =>
      compileFormula('H(1; "x"; 3)', { functions, result: number2 })
    ).toThrow(
      new TypeError(
        'formula: parameter 2 of the function "H" must be { type: "number", scale } or { type: "text" | "boolean" | "date" }, received undefined'
      )
    );
  });

  test("compileFormulaSet took time in the square of a long chain's length", () => {
    // 0.1.6: 20 000 formulas, each reading the one before, took about 11 s; each formula
    // searched every formula after it for a ring.
    const definitions: Record<
      string,
      { source: string; result: { type: "number"; scale: number } }
    > = {};
    for (let index = 0; index < 20_000; index += 1) {
      definitions[`f${index}`] = {
        source: index === 0 ? "x" : `f${index - 1} + 1`,
        result: number(0),
      };
    }
    expect(
      elapsed(() => {
        const outcome = compileFormulaSet(definitions);
        expect(outcome.ok).toBe(false);
      })
    ).toBeLessThan(5_000);
  });

  test("a formula full of unknown names took seconds against many variables", () => {
    // 0.1.6: about 2.4 s for 150 long unknown names and 6.7 s for 3 300 short ones against
    // 1 000 variables; each was measured against every variable in full.
    const variables: FormulaEnvironment["variables"] = Object.fromEntries(
      Array.from({ length: 1_000 }, (_, index) => [
        `v${"x".repeat(58)}${String(index).padStart(4, "0")}`,
        number(2),
      ])
    );
    const long = Array.from(
      { length: 150 },
      (_, index) => `u${"y".repeat(58)}${String(index).padStart(4, "0")}`
    );
    expect(
      elapsed(() => {
        expect(
          issuesOf(`TOPLA([${long.join(";")}])`, number(2), { variables })
        ).toHaveLength(150);
        expect(
          issuesOf(`TOPLA([${Array(3_300).fill("q").join(";")}])`, number(2), {
            variables,
          })
        ).toHaveLength(3_300);
      })
    ).toBeLessThan(1_500);
  });

  test("a number joined to a digit or letter outside ASCII and the BMP was misreported", () => {
    // 0.1.6: "12٣" spanned only "12"; "12𝐀" was an unexpected token at "𝐀".
    expect(issueOf("12٣", number(0))).toMatchObject({
      code: "invalid-number",
      start: 0,
      end: 3,
    });
    expect(issueOf("12𝐀", number(0))).toMatchObject({
      code: "invalid-number",
      start: 0,
      end: 4,
    });
  });
});
