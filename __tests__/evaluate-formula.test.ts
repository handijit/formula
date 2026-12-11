import { describe, expect, test } from "vitest";

import evaluateFormula from "../lib/modules/evaluate-formula";
import type {
  EvaluateOptions,
  Formula,
  FormulaValues,
} from "../lib/types/formula";
import { compiled, DATE, number } from "./support/formula";

const variables = {
  tutar: { type: "number", scale: 2 },
  ad: { type: "text" },
  açık: { type: "boolean" },
  vade: { type: "date" },
  liste: { type: "list", item: { type: "number", scale: 0 } },
  boşluk: { type: "text", nullable: true },
} as const;
const reader = compiled(
  'tutar > 0 ve ad <> "" ve açık ve vade = vade ve 1 içinde liste ve boşluk = boş',
  { type: "boolean" },
  { variables }
);
const good = {
  tutar: 100,
  ad: "a",
  açık: true,
  vade: "2026-11-12",
  liste: [1],
  boşluk: null,
};
const evaluate = (
  values: unknown,
  options?: unknown,
  formula: unknown = reader
): unknown =>
  evaluateFormula(
    formula as Formula,
    values as FormulaValues,
    options as EvaluateOptions
  );

describe("evaluateFormula", () => {
  test("should evaluate with every value of its type", () => {
    expect(evaluate(good)).toEqual({ ok: true, value: true });
  });

  test("should want a formula made by this package", () => {
    const message =
      "formula: the first argument must be a formula made by compileFormula or compileFormulaSet";
    for (const formula of [
      null,
      {},
      { program: null },
      { program: {} },
      { program: { root: {}, variables: {} } },
      { program: { root: null, variables: new Map() } },
    ]) {
      expect(() => evaluate(good, undefined, formula)).toThrow(
        new TypeError(message)
      );
    }
  });

  test("should want the values as an object", () => {
    expect(() => evaluate(null)).toThrow(
      new TypeError(
        "evaluateFormula: values must be an object keyed by variable name, received null"
      )
    );
    expect(() => evaluate([1])).toThrow("received an array");
  });

  test("should want every variable the formula reads, as an own property", () => {
    const rest: Record<string, unknown> = { ...good };
    delete rest.tutar;
    expect(() => evaluate(rest)).toThrow(
      new TypeError(
        'evaluateFormula: no value for the variable "tutar", which the formula reads'
      )
    );
    expect(() =>
      evaluate(Object.assign(Object.create({ tutar: 1 }), rest))
    ).toThrow('no value for the variable "tutar"');
  });

  test("should want a safe integer for a number", () => {
    for (const tutar of [1.5, Number.NaN, Infinity, "1", 2 ** 53, null, 1n]) {
      expect(() => evaluate({ ...good, tutar })).toThrow(TypeError);
    }
    expect(() => evaluate({ ...good, tutar: 1.5 })).toThrow(
      new TypeError(
        'formula: the variable "tutar" must be a safe integer (a number at scale 2), received 1.5'
      )
    );
  });

  test("should want a string, a boolean and a calendar day", () => {
    expect(() => evaluate({ ...good, ad: 1 })).toThrow(
      'the variable "ad" must be a string, received 1'
    );
    expect(() => evaluate({ ...good, açık: "evet" })).toThrow(
      'the variable "açık" must be a boolean, received "evet"'
    );
    for (const vade of [
      "12.11.2026",
      "2026-02-30",
      "0000-01-01",
      "2026-13-01",
      "2026-1-1",
      20_261_112,
    ]) {
      expect(() => evaluate({ ...good, vade })).toThrow(
        'the variable "vade" must be a calendar day like "2026-11-12"'
      );
    }
    expect(() => evaluate({ ...good, vade: "2026-01-00" })).toThrow(TypeError);
  });

  test("should want null only where the variable is nullable", () => {
    expect(() => evaluate({ ...good, ad: null })).toThrow(
      'the variable "ad" must be a string, received null'
    );
  });

  test("should want a list as an array of its items, with no hole", () => {
    expect(() => evaluate({ ...good, liste: 1 })).toThrow(
      new TypeError(
        'formula: the variable "liste" must be an array of a safe integer (a number at scale 0)s, received 1'
      )
    );
    expect(() => evaluate({ ...good, liste: [1, "2"] })).toThrow(
      'item 1 of the variable "liste" must be a safe integer'
    );
    // eslint-disable-next-line no-sparse-arrays -- the hole is the point
    expect(() => evaluate({ ...good, liste: [1, , 3] })).toThrow(
      'item 1 of the variable "liste" must be a safe integer (a number at scale 0), received undefined'
    );
  });

  test("should want the options as an object and today as a calendar day", () => {
    expect(() => evaluate(good, null)).toThrow(
      new TypeError("evaluateFormula: options must be an object, received null")
    );
    expect(() => evaluate(good, { today: "2026-11-31" })).toThrow(
      new TypeError(
        'evaluateFormula: today must be a calendar day like "2026-11-12", received "2026-11-31"'
      )
    );
    expect(evaluate(good, { today: "2026-11-30" })).toEqual({
      ok: true,
      value: true,
    });
  });

  test("should want today for a formula that calls BUGÜN()", () => {
    const today = compiled("BUGÜN()", DATE);
    expect(() => evaluate({}, {}, today)).toThrow(
      new TypeError(
        "evaluateFormula: the formula calls BUGÜN(), so options.today is required"
      )
    );
    expect(evaluate({}, { today: "2026-12-12" }, today)).toEqual({
      ok: true,
      value: "2026-12-12",
    });
  });

  test("should give an issue, not an exception, for what the values make of it", () => {
    const quotient = compiled("10 / tutar", number(0), { variables });
    expect(evaluate({ tutar: 0 }, undefined, quotient)).toEqual({
      ok: false,
      issue: {
        code: "division-by-zero",
        message: expect.stringContaining("Sıfıra bölünemez") as string,
        start: 5,
        end: 10,
      },
    });
  });
});
