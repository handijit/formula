import { describe, expect, test, vi } from "vitest";

import compileFormula from "../lib/modules/compile-formula";
import evaluateFormula from "../lib/modules/evaluate-formula";
import type { FunctionDefinition } from "../lib/types/functions";
import type { FormulaInput } from "../lib/types/values";
import {
  compiled,
  DATE,
  evaluationIssueOf,
  number,
  TEXT,
  valueOf,
} from "./support/formula";

const variables = {
  tutar: { type: "number", scale: 2, nullable: true },
  vade: { type: "date" },
} as const;

describe("a host function", () => {
  test("should get numbers rounded once to the parameter's scale, days as text", () => {
    const evaluate = vi.fn<(args: readonly FormulaInput[]) => string>(
      () => "2026-11-19"
    );
    const functions = {
      İŞGÜNÜEKLE: {
        parameters: [DATE, number(0), number(2)],
        result: DATE,
        summary: "Tarihe iş günü ekler.",
        evaluate,
      },
    };
    expect(
      valueOf("isgunuekle(vade; 4,5; 1 / 3)", DATE, {
        variables,
        functions,
        values: { tutar: null, vade: "2026-11-12" },
      })
    ).toBe("2026-11-19");
    expect(evaluate).toHaveBeenCalledWith(["2026-11-12", 5, 33]);
    const [args] = evaluate.mock.calls[0] as [readonly FormulaInput[]];
    expect(Object.isFrozen(args)).toBe(true);
  });

  test("should get a list as a frozen array of host values", () => {
    const evaluate = vi.fn(
      (args: readonly FormulaInput[]) => (args[0] as readonly number[]).length
    );
    const functions = {
      SAY: {
        parameters: [{ type: "list", item: number(1) }],
        result: number(0),
        evaluate,
      },
      İLK: {
        parameters: [{ type: "list", item: TEXT }],
        result: TEXT,
        evaluate: (args: readonly FormulaInput[]) =>
          (args[0] as readonly string[])[0] ?? null,
      },
    } satisfies Record<string, FunctionDefinition>;
    expect(valueOf("SAY([1,25; 2; 1 / 3])", number(0), { functions })).toBe(3);
    expect(evaluate.mock.calls[0]?.[0]).toEqual([[13, 20, 3]]);
    expect(Object.isFrozen(evaluate.mock.calls[0]?.[0][0])).toBe(true);
    expect(valueOf('İLK(["b"; "a"])', TEXT, { functions })).toBe("b");
    expect(valueOf("İLK([])", TEXT, { functions })).toBeNull();
  });

  test("should not be called with a blank value unless the parameter is nullable", () => {
    const strict = vi.fn(() => 1);
    const lenient = vi.fn((args: readonly FormulaInput[]) =>
      args[0] === null ? 0 : 1
    );
    const functions = {
      KATI: { parameters: [number(2)], result: number(0), evaluate: strict },
      ESNEK: {
        parameters: [{ ...number(2), nullable: true }],
        result: number(0),
        evaluate: lenient,
      },
    };
    const values = { tutar: null, vade: "2026-01-01" };
    expect(
      valueOf("KATI(tutar)", number(0), { variables, functions, values })
    ).toBeNull();
    expect(strict).not.toHaveBeenCalled();
    expect(
      valueOf("ESNEK(tutar)", number(0), { variables, functions, values })
    ).toBe(0);
    expect(lenient).toHaveBeenCalledWith([null]);
  });

  test("should evaluate every argument before a blank skips the call", () => {
    const functions = {
      İKİ: {
        parameters: [number(0), number(0)],
        result: number(0),
        evaluate: () => 1,
      },
    };
    expect(
      evaluationIssueOf("İKİ(boş; 1 / 0)", number(0), { functions }).code
    ).toBe("division-by-zero");
  });

  test("should refuse a number argument past the safe range at its scale", () => {
    const functions = {
      F: { parameters: [number(2)], result: number(0), evaluate: () => 1 },
    };
    expect(
      evaluationIssueOf("1 + F(9007199254740991)", number(0), { functions })
    ).toEqual({
      code: "out-of-range",
      message:
        "F işlevinin 1. değeri çok büyük: saklanabilecek en büyük sayıyı aşıyor.",
      start: 6,
      end: 22,
    });
  });

  test("should check what it returns against its result type", () => {
    const functions = {
      YANLIŞ_TÜR: { parameters: [], result: number(2), evaluate: () => 1.5 },
      METİN: { parameters: [], result: TEXT, evaluate: () => 1 },
      BOŞ_VERİR: { parameters: [], result: DATE, evaluate: () => null },
      TARİH_VERİR: {
        parameters: [],
        result: DATE,
        evaluate: () => "2026-02-30",
      },
    };
    const formula = compiled("YANLIŞ_TÜR()", number(2), { functions });
    expect(() => evaluateFormula(formula, {})).toThrow(
      new TypeError(
        'formula: the result of the function "YANLIŞ_TÜR" must be a safe integer (a number at scale 2), received 1.5'
      )
    );
    expect(() =>
      evaluateFormula(compiled("METİN()", TEXT, { functions }), {})
    ).toThrow(
      'the result of the function "METİN" must be a string, received 1'
    );
    expect(valueOf("BOŞ_VERİR()", DATE, { functions })).toBeNull();
    expect(() =>
      evaluateFormula(compiled("TARİH_VERİR()", DATE, { functions }), {})
    ).toThrow(
      'must be a calendar day like "2026-11-12", received "2026-02-30"'
    );
  });

  test("should read a number it returns at its result's scale", () => {
    const functions = {
      KDV: {
        parameters: [number(2)],
        result: number(2),
        evaluate: ([amount]: readonly FormulaInput[]) =>
          Math.round((amount as number) * 0.2),
      },
    };
    expect(valueOf("KDV(100) + 0,001", number(3), { functions })).toBe(20_001);
  });

  test("should let what it throws go up", () => {
    const failure = new Error("holiday calendar missing");
    const functions = {
      HATA: {
        parameters: [],
        result: number(0),
        evaluate: () => {
          throw failure;
        },
      },
    };
    expect(() =>
      evaluateFormula(compiled("1 + HATA()", number(0), { functions }), {})
    ).toThrow(failure);
  });

  test("should share a name with a variable, since a call has parentheses", () => {
    const functions = {
      tutar: { parameters: [], result: number(2), evaluate: () => 100 },
    };
    expect(
      valueOf("tutar() + tutar", number(2), {
        variables,
        functions,
        values: { tutar: 50, vade: "2026-01-01" },
      })
    ).toBe(150);
  });

  test("should be listed among the functions a formula calls", () => {
    const functions = {
      F: { parameters: [], result: number(0), evaluate: () => 1 },
    };
    const outcome = compileFormula("F() + YUVARLA(F(); 0) + f()", {
      functions,
      result: number(0),
    });
    expect(outcome.ok && outcome.formula.functions).toEqual(["F", "YUVARLA"]);
  });
});
