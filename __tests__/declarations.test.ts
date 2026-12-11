import { describe, expect, test } from "vitest";

import compileFormula from "../lib/modules/compile-formula";
import type { CompileOptions } from "../lib/types/formula";
import { number } from "./support/formula";

const RESULT = number(0);
const compile = (options: unknown, source: unknown = "1"): unknown =>
  compileFormula(source as string, options as CompileOptions);
const withVariables = (variables: unknown): unknown =>
  compile({ variables, result: RESULT });
const withFunctions = (functions: unknown): unknown =>
  compile({ functions, result: RESULT });
const NAME_RULE =
  "cannot be written in a formula; use letters, digits and _, in dot-separated parts that start with a letter or _, at most 64 characters, and no keyword (ve, veya, değil, doğru, yanlış, boş, içinde)";

describe("the source and the options", () => {
  test("should want the source as a string", () => {
    expect(() => compile({ result: RESULT }, 12)).toThrow(
      new TypeError("compileFormula: source must be a string, received 12")
    );
  });

  test("should want an options object", () => {
    expect(() => compile(null)).toThrow(
      new TypeError("formula: expected an options object, received null")
    );
    expect(() => compile([])).toThrow("received an array");
  });

  test("should want a result type", () => {
    expect(() => compile({})).toThrow(
      new TypeError(
        'formula: the result must be { type: "number", scale } or { type: "text" | "boolean" | "date" }, received undefined'
      )
    );
    expect(() => compile({ result: { type: "list", item: RESULT } })).toThrow(
      'received "list"'
    );
  });
});

describe("variables", () => {
  test("should want an object keyed by name", () => {
    expect(() => withVariables([])).toThrow(
      new TypeError(
        "formula: variables must be an object keyed by name, received an array"
      )
    );
    expect(() => withVariables("tutar")).toThrow('received "tutar"');
  });

  test("should want names a formula can write", () => {
    for (const name of [
      "1x",
      "a b",
      "a-b",
      "a.",
      ".a",
      "",
      "ve",
      "DOĞRU",
      "Bos",
      "a".repeat(65),
    ]) {
      expect(() => withVariables({ [name]: RESULT }), name).toThrow(TypeError);
    }
    expect(() => withVariables({ "tutar ": RESULT })).toThrow(
      new TypeError(`formula: the variable name "tutar " ${NAME_RULE}`)
    );
    expect(() => withVariables({ ["x".repeat(65)]: RESULT })).toThrow(
      "the variable name a string of 65 characters cannot"
    );
  });

  test("should refuse two names that are one in a formula", () => {
    expect(() => withVariables({ yaş: RESULT, YAS: RESULT })).toThrow(
      new TypeError(
        'formula: "YAS" and "yaş" are the same name in a formula, which ignores case and accents; rename one'
      )
    );
  });

  test("should want a well-formed type", () => {
    expect(() => withVariables({ a: null })).toThrow(
      new TypeError(
        'formula: the variable "a" must be { type: "number", scale } or { type: "text" | "boolean" | "date" }, received null'
      )
    );
    expect(() => withVariables({ a: { type: "money" } })).toThrow(
      'received "money"'
    );
    expect(() => withVariables({ a: { type: "number" } })).toThrow(
      new TypeError(
        'formula: the variable "a" is a number and needs a whole scale, received undefined'
      )
    );
    expect(() => withVariables({ a: { type: "number", scale: 1.5 } })).toThrow(
      "needs a whole scale, received 1.5"
    );
    expect(() => withVariables({ a: { type: "number", scale: "2" } })).toThrow(
      'needs a whole scale, received "2"'
    );
    expect(() => withVariables({ a: { type: "number", scale: 21 } })).toThrow(
      new RangeError(
        'formula: the variable "a" has scale 21; a scale is 0 to 20 digits'
      )
    );
    expect(() => withVariables({ a: { type: "number", scale: -1 } })).toThrow(
      RangeError
    );
    expect(() =>
      withVariables({ a: { type: "list", item: { type: "list" } } })
    ).toThrow('the items of the variable "a" must be');
    expect(() => withVariables({ a: { type: "list" } })).toThrow(
      'the items of the variable "a" must be { type: "number", scale } or { type: "text" | "boolean" | "date" }, received undefined'
    );
  });

  test("should want nullable as a boolean", () => {
    expect(() =>
      withVariables({ a: { type: "text", nullable: "yes" } })
    ).toThrow(
      new TypeError(
        'formula: nullable of the variable "a" must be a boolean, received "yes"'
      )
    );
    expect(() => withVariables({ a: { type: "text", nullable: 1 } })).toThrow(
      "received 1"
    );
  });

  test("should name a value of any other kind by its type", () => {
    expect(() => withVariables({ a: () => 1 })).toThrow("received function");
    expect(() => withVariables({ a: 1n })).toThrow("received bigint");
    expect(() => withVariables({ a: true })).toThrow("received true");
    expect(() => withVariables({ a: { type: Symbol("t") } })).toThrow(
      "received symbol"
    );
  });
});

describe("functions", () => {
  const definition = { parameters: [], result: RESULT, evaluate: () => 1 };

  test("should want an object keyed by name", () => {
    expect(() => withFunctions(1)).toThrow(
      new TypeError(
        "formula: functions must be an object keyed by name, received 1"
      )
    );
  });

  test("should want names a formula can write, unlike every built-in one", () => {
    expect(() => withFunctions({ "İŞ GÜNÜ": definition })).toThrow(
      new TypeError(`formula: the function name "İŞ GÜNÜ" ${NAME_RULE}`)
    );
    expect(() => withFunctions({ eger: definition })).toThrow(
      new TypeError(
        'formula: the function "eger" has the name of the built-in EĞER; choose another name'
      )
    );
    expect(() =>
      withFunctions({ İŞGÜNÜ: definition, isgunu: definition })
    ).toThrow('formula: "isgunu" and "İŞGÜNÜ" are the same name');
  });

  test("should want a definition with parameters, a result and evaluate", () => {
    expect(() => withFunctions({ F: [] })).toThrow(
      new TypeError(
        'formula: the function "F" must be an object with parameters, result and evaluate, received an array'
      )
    );
    expect(() =>
      withFunctions({ F: { ...definition, evaluate: "x" } })
    ).toThrow(
      new TypeError(
        'formula: the function "F" needs an evaluate function, received "x"'
      )
    );
    expect(() => withFunctions({ F: { ...definition, summary: 1 } })).toThrow(
      new TypeError(
        'formula: the summary of the function "F" must be a string, received 1'
      )
    );
    expect(() =>
      withFunctions({ F: { ...definition, parameters: undefined } })
    ).toThrow(
      new TypeError(
        'formula: the function "F" needs a parameters array, received undefined'
      )
    );
    expect(() =>
      withFunctions({ F: { ...definition, parameters: [{ type: "x" }] } })
    ).toThrow('parameter 1 of the function "F" must be');
    expect(() =>
      withFunctions({
        F: { ...definition, parameters: [{ type: "text", nullable: 0 }] },
      })
    ).toThrow('nullable of parameter 1 of the function "F" must be a boolean');
    expect(() =>
      withFunctions({ F: { ...definition, result: { type: "list" } } })
    ).toThrow('the result of the function "F" must be');
  });

  test("should accept a summary and a nullable list parameter", () => {
    expect(
      withFunctions({
        F: {
          ...definition,
          summary: "Bir.",
          parameters: [
            { type: "list", item: { type: "text" }, nullable: true },
          ],
        },
      })
    ).toMatchObject({ ok: true });
  });
});
