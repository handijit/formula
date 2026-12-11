import { describe, expect, test } from "vitest";

import compileFormulaSet from "../lib/modules/compile-formula-set";
import evaluateFormulaSet from "../lib/modules/evaluate-formula-set";
import type { FormulaSet } from "../lib/types/formula";
import { DATE, number } from "./support/formula";

const money = number(2);
const compileSet = (
  ...args: Parameters<typeof compileFormulaSet>
): FormulaSet => {
  const outcome = compileFormulaSet(...args);
  if (!outcome.ok) expect.fail(JSON.stringify(outcome.issues));
  return outcome.set;
};
const quotation = compileSet(
  {
    toplam: { source: "ara_toplam + kdv", result: money },
    kdv: { source: "ara_toplam * kdv_oranı / 100", result: money },
    ara_toplam: { source: "miktar * birim_fiyat", result: money },
  },
  {
    variables: {
      miktar: number(4),
      birim_fiyat: number(4),
      kdv_oranı: money,
    },
  }
);

describe("evaluateFormulaSet", () => {
  test("should round each result to its scale before the next formula reads it", () => {
    expect(
      evaluateFormulaSet(quotation, {
        miktar: 25_000,
        birim_fiyat: 123_456,
        kdv_oranı: 2000,
      })
    ).toEqual({
      ok: true,
      values: { ara_toplam: 3086, kdv: 617, toplam: 3703 },
    });
  });

  test("should read other formulas inside lists and calls", () => {
    const listed = compileSet({
      a: { source: "2", result: money },
      b: { source: "TOPLA([a; a]; MUTLAK(-a))", result: money },
    });
    expect(listed.order).toEqual(["a", "b"]);
    expect(evaluateFormulaSet(listed, {})).toEqual({
      ok: true,
      values: { a: 200, b: 600 },
    });
  });

  test("should pass boş on to the formulas that read it", () => {
    const blank = compileSet(
      {
        a: { source: "EĞER(x > 0; x; boş)", result: money },
        b: { source: "EĞERBOŞSA(a; -1)", result: money },
      },
      { variables: { x: money } }
    );
    expect(evaluateFormulaSet(blank, { x: 0 })).toEqual({
      ok: true,
      values: { a: null, b: -100 },
    });
  });

  test("should stop at the first issue, with the formula it came from", () => {
    const failing = compileSet(
      {
        a: { source: "1 / x", result: money },
        b: { source: "a / 0", result: money },
      },
      { variables: { x: money } }
    );
    expect(evaluateFormulaSet(failing, { x: 0 })).toEqual({
      ok: false,
      issue: {
        code: "division-by-zero",
        message: expect.stringContaining("Sıfıra bölünemez") as string,
        start: 4,
        end: 5,
        formula: "a",
      },
    });
    const second = evaluateFormulaSet(failing, { x: 100 });
    expect(second.ok === false && second.issue.formula).toBe("b");
  });

  test("should want today when any formula calls BUGÜN()", () => {
    const dated = compileSet({
      a: { source: "1", result: money },
      b: { source: "BUGÜN()", result: DATE },
    });
    expect(() => evaluateFormulaSet(dated, {})).toThrow(
      new TypeError(
        "evaluateFormulaSet: the formula calls BUGÜN(), so options.today is required"
      )
    );
    expect(evaluateFormulaSet(dated, {}, { today: "2026-12-12" })).toEqual({
      ok: true,
      values: { a: 100, b: "2026-12-12" },
    });
  });

  test("should want the host's values as evaluateFormula does", () => {
    expect(() =>
      evaluateFormulaSet(quotation, { miktar: 1, birim_fiyat: 1 })
    ).toThrow(
      new TypeError(
        'evaluateFormulaSet: no value for the variable "kdv_oranı", which the formula reads'
      )
    );
    expect(() => evaluateFormulaSet(quotation, null as never)).toThrow(
      "evaluateFormulaSet: values must be an object keyed by variable name"
    );
    expect(() =>
      evaluateFormulaSet(
        quotation,
        { miktar: 1, birim_fiyat: 1, kdv_oranı: 1 },
        null as never
      )
    ).toThrow("evaluateFormulaSet: options must be an object, received null");
  });

  test("should want a set made by compileFormulaSet", () => {
    for (const forged of [
      null,
      {},
      { order: [] },
      { order: {}, formulas: {} },
    ]) {
      expect(() => evaluateFormulaSet(forged as never, {})).toThrow(
        "evaluateFormulaSet: expected a set made by compileFormulaSet"
      );
    }
    expect(() =>
      evaluateFormulaSet({ order: ["x"], formulas: {} } as never, {})
    ).toThrow(
      new TypeError(
        'formula: the formula "x" must be a formula made by compileFormula or compileFormulaSet'
      )
    );
  });
});
