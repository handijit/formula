import { describe, expect, expectTypeOf, test } from "vitest";

import {
  BUILTIN_FUNCTIONS,
  compileFormula,
  compileFormulaSet,
  evaluateFormula,
  evaluateFormulaSet,
  FORMULA_LIMITS,
} from "../lib/index";
import type {
  CompileOptions,
  CompileResult,
  CompileSetResult,
  EvaluateOptions,
  EvaluationResult,
  EvaluationSetResult,
  Formula,
  FormulaDefinition,
  FormulaEnvironment,
  FormulaInput,
  FormulaIssue,
  FormulaIssueCode,
  FormulaOutput,
  FormulaProgram,
  FormulaScalarInput,
  FormulaSet,
  FormulaSetIssue,
  FormulaValues,
  FunctionDefinition,
  FunctionInfo,
  ListType,
  OutputOf,
  ParameterDeclaration,
  ScalarType,
  ValueType,
  VariableDeclaration,
} from "../lib/index";

describe("type surface", () => {
  test("should keep the signatures of @handijit/formula 0.1.6", () => {
    expectTypeOf(compileFormulaSet).toEqualTypeOf<
      (
        definitions: Readonly<
          Record<
            string,
            { readonly source: string; readonly result: ScalarType }
          >
        >,
        options?: FormulaEnvironment
      ) => CompileSetResult
    >();
    expectTypeOf(evaluateFormulaSet).toEqualTypeOf<
      (
        set: FormulaSet,
        values: FormulaValues,
        options?: EvaluateOptions
      ) => EvaluationSetResult
    >();
    expectTypeOf(BUILTIN_FUNCTIONS).toEqualTypeOf<readonly FunctionInfo[]>();
    expectTypeOf(FORMULA_LIMITS).toEqualTypeOf<
      Readonly<{
        sourceLength: 10_000;
        depth: 100;
        digits: 30;
        nameLength: 64;
        scale: 20;
      }>
    >();
  });

  test("should keep the literal result type and type the value from it", () => {
    const condition = compileFormula("doğru", { result: { type: "boolean" } });
    expectTypeOf(condition).toEqualTypeOf<
      CompileResult<{ readonly type: "boolean" }>
    >();
    if (!condition.ok) expect.fail("did not compile");
    const value = evaluateFormula(condition.formula, {});
    expectTypeOf(value).toEqualTypeOf<
      EvaluationResult<{ readonly type: "boolean" }>
    >();
    if (value.ok) expectTypeOf(value.value).toEqualTypeOf<boolean | null>();

    const amount = compileFormula("1", {
      result: { type: "number", scale: 2 },
    });
    if (!amount.ok) expect.fail("did not compile");
    const sum = evaluateFormula(amount.formula, {});
    if (sum.ok) expectTypeOf(sum.value).toEqualTypeOf<number | null>();
    expect(sum).toEqual({ ok: true, value: 100 });

    expectTypeOf<OutputOf<{ type: "text" }>>().toEqualTypeOf<string>();
    expectTypeOf<OutputOf<{ type: "date" }>>().toEqualTypeOf<string>();
  });

  test("should keep the shapes of the declarations", () => {
    expectTypeOf<ValueType>().toEqualTypeOf<ScalarType | ListType>();
    expectTypeOf<FormulaScalarInput>().toEqualTypeOf<
      number | string | boolean
    >();
    expectTypeOf<FormulaInput>().toEqualTypeOf<
      FormulaScalarInput | readonly FormulaScalarInput[] | null
    >();
    expectTypeOf<FormulaOutput>().toEqualTypeOf<
      number | string | boolean | null
    >();
    expectTypeOf<VariableDeclaration["nullable"]>().toEqualTypeOf<
      boolean | undefined
    >();
    expectTypeOf<ParameterDeclaration>().toExtend<ValueType>();
    expectTypeOf<FunctionDefinition["evaluate"]>().toEqualTypeOf<
      (args: readonly FormulaInput[]) => FormulaOutput
    >();
    expectTypeOf<FormulaDefinition>().toEqualTypeOf<{
      readonly source: string;
      readonly result: ScalarType;
    }>();
    expectTypeOf<CompileOptions["result"]>().toEqualTypeOf<ScalarType>();
    expectTypeOf<Formula["program"]>().toEqualTypeOf<FormulaProgram>();
    expectTypeOf<FormulaSetIssue>().toExtend<FormulaIssue>();
    expectTypeOf<FormulaIssue["code"]>().toEqualTypeOf<FormulaIssueCode>();
  });

  test("should refuse a result type that is not one", () => {
    // @ts-expect-error a list is not a result type
    expect(() => compileFormula("1", { result: { type: "list" } })).toThrow(
      TypeError
    );
    // @ts-expect-error the result is required
    expect(() => compileFormula("1", {})).toThrow(TypeError);
  });

  test("should not let a program be made by hand", () => {
    // @ts-expect-error a FormulaProgram comes only from compileFormula
    const program: FormulaProgram = {};
    expect(program).toEqual({});
  });
});
