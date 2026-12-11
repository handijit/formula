// A formula is text a user types: it must never run as code, reach past the declared names, or
// cost more than milliseconds, whatever it says.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, describe, expect, test, vi } from "vitest";

import compileFormula from "../lib/modules/compile-formula";
import compileFormulaSet from "../lib/modules/compile-formula-set";
import evaluateFormula from "../lib/modules/evaluate-formula";
import evaluateFormulaSet from "../lib/modules/evaluate-formula-set";
import type { FormulaInput } from "../lib/types/values";
import {
  BOOLEAN,
  compiled,
  issuesOf,
  number,
  TEXT,
  valueOf,
} from "./support/formula";

const LIB = join(import.meta.dirname, "..", "lib");
const sources = (directory: string): string[] =>
  readdirSync(directory, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? sources(join(directory, entry.name))
      : [join(directory, entry.name)]
  );
const elapsed = (work: () => unknown): number => {
  const started = performance.now();
  work();
  return performance.now() - started;
};

afterEach(() => {
  // Nothing a test does may leave a property on the shared prototypes.
  expect(Object.keys(Object.prototype)).toEqual([]);
  expect(Object.keys(Array.prototype)).toEqual([]);
});

describe("text never becomes code", () => {
  test("should have no eval, Function constructor or dynamic import in the source", () => {
    const files = sources(LIB);
    expect(files.length).toBeGreaterThan(20);
    for (const file of files) {
      const code = readFileSync(file, "utf8");
      expect(code, file).not.toMatch(/\beval\s*\(/);
      expect(code, file).not.toMatch(/\bFunction\s*\(/);
      expect(code, file).not.toMatch(/\bimport\s*\(/);
      expect(code, file).not.toMatch(/\brequire\s*\(/);
      expect(code, file).not.toMatch(/\bglobalThis\b|\bprocess\b/);
    }
  });

  test("should read JavaScript as an unknown function or name, and run none of it", () => {
    const evaluate = vi.spyOn(globalThis, "eval");
    const attempts = {
      'eval("1")': "unknown-function",
      'Function("return 1")': "unknown-function",
      constructor: "unknown-name",
      __proto__: "unknown-name",
      "toString()": "unknown-function",
      hasOwnProperty: "unknown-name",
      this: "unknown-name",
      globalThis: "unknown-name",
      process: "unknown-name",
      require: "unknown-name",
      "x.constructor": "unknown-name",
      "Object.prototype": "unknown-name",
    };
    for (const [source, code] of Object.entries(attempts)) {
      expect(issuesOf(source, number(0))[0]?.code, source).toBe(code);
    }
    for (const source of [
      "constructor.constructor('return this')()",
      'x["constructor"]',
      "(() => 1)()",
      "a = 1; b",
      "`${1}`",
      "1 /* comment */",
      "new Date()",
      "x?.y",
      "a || b",
      "!doğru",
    ]) {
      expect(issuesOf(source, number(0)).length, source).toBe(1);
    }
    expect(evaluate).not.toHaveBeenCalled();
  });
});

describe("only the declared names", () => {
  const prototypeNames = {
    __proto__: number(0),
    constructor: TEXT,
    toString: BOOLEAN,
    hasOwnProperty: number(0),
    valueOf: number(0),
  };
  // A computed key makes "__proto__" an own property, as JSON.parse does.
  const variables = { ...prototypeNames, ["__proto__"]: number(0) };

  test("should declare and read names that a prototype also has", () => {
    const values = JSON.parse(
      '{"__proto__": 5, "constructor": "x", "toString": true, "hasOwnProperty": 1, "valueOf": 2}'
    ) as Record<string, FormulaInput>;
    expect(
      valueOf(
        '__proto__ + hasOwnProperty + valueOf + EĞER(toString ve constructor = "X"; 1; 0)',
        number(0),
        { variables, values }
      )
    ).toBe(9);
  });

  test("should never read a value from the prototype of the values", () => {
    const formula = compiled("valueOf", number(0), { variables });
    expect(() => evaluateFormula(formula, {})).toThrow(
      'no value for the variable "valueOf"'
    );
    expect(() =>
      evaluateFormula(
        formula,
        Object.create({ valueOf: 1 }) as Record<string, never>
      )
    ).toThrow('no value for the variable "valueOf"');
  });

  test("should ask the values for the declared names only", () => {
    const asked: PropertyKey[] = [];
    const values = new Proxy(
      { tutar: 100, gizli: 1 },
      {
        get: (target, key, receiver) => {
          asked.push(key);
          return Reflect.get(target, key, receiver) as unknown;
        },
        getOwnPropertyDescriptor: (target, key) => {
          asked.push(key);
          return Reflect.getOwnPropertyDescriptor(target, key);
        },
      }
    );
    const formula = compiled("tutar * 2", number(2), {
      variables: { tutar: number(2), gizli: number(0) },
    });
    expect(evaluateFormula(formula, values)).toEqual({ ok: true, value: 200 });
    expect(new Set(asked)).toEqual(new Set(["tutar"]));
  });

  test("should not take a variable or a function a declaration inherits", () => {
    const inherited = Object.create({ tutar: number(2) }) as Record<
      string,
      never
    >;
    expect(
      issuesOf("tutar", number(2), { variables: inherited })[0]?.code
    ).toBe("unknown-name");
    const functions = Object.create({
      F: { parameters: [], result: number(0), evaluate: () => 1 },
    }) as Record<string, never>;
    expect(issuesOf("F()", number(0), { functions })[0]?.code).toBe(
      "unknown-function"
    );
  });

  test("should call a host function named like a prototype member", () => {
    const functions = {
      ["__proto__"]: { parameters: [], result: number(0), evaluate: () => 7 },
      constructor: { parameters: [], result: number(0), evaluate: () => 1 },
    };
    expect(
      valueOf("__proto__() + constructor()", number(0), { functions })
    ).toBe(8);
  });

  test("should compile and evaluate a set whose formulas are named like prototype members", () => {
    const outcome = compileFormulaSet({
      ["__proto__"]: { source: "1", result: number(0) },
      constructor: { source: "__proto__ + 1", result: number(0) },
      toString: { source: "constructor * 2", result: number(0) },
    });
    if (!outcome.ok) expect.fail(JSON.stringify(outcome.issues));
    const result = evaluateFormulaSet(outcome.set, {});
    expect(result.ok && Object.entries(result.values)).toEqual([
      ["__proto__", 1],
      ["constructor", 2],
      ["toString", 4],
    ]);
  });
});

describe("nothing changes behind the formula's back", () => {
  test("should copy the declarations, so later edits do not reach a compiled formula", () => {
    const variables = { tutar: { type: "number" as const, scale: 2 } };
    const evaluate = vi.fn(() => 1);
    const functions = { F: { parameters: [], result: number(0), evaluate } };
    const formula = compiled("tutar + F()", number(2), {
      variables,
      functions,
    });
    variables.tutar.scale = 0;
    functions.F.evaluate = vi.fn(() => 99);
    expect(evaluateFormula(formula, { tutar: 150 })).toEqual({
      ok: true,
      value: 250,
    });
    expect(evaluate).toHaveBeenCalledTimes(1);
  });

  test("should freeze what it gives back", () => {
    const formula = compiled("tutar", number(2), {
      variables: { tutar: number(2) },
    });
    expect(Object.isFrozen(formula)).toBe(true);
    expect(Object.isFrozen(formula.variables)).toBe(true);
    expect(Object.isFrozen(formula.functions)).toBe(true);
    expect(Object.isFrozen(formula.program)).toBe(true);
    const outcome = compileFormula("x + y", { result: number(0) });
    expect(outcome.ok === false && Object.isFrozen(outcome.issues)).toBe(true);
    expect(outcome.ok === false && Object.isFrozen(outcome.issues[0])).toBe(
      true
    );
  });

  test("should pass a host function frozen arguments", () => {
    const functions = {
      KIR: {
        parameters: [{ type: "list" as const, item: number(0) }],
        result: number(0),
        evaluate: (args: readonly FormulaInput[]) => {
          expect(() => {
            (args as FormulaInput[]).push(1);
          }).toThrow(TypeError);
          expect(() => {
            (args[0] as number[]).push(1);
          }).toThrow(TypeError);
          return 1;
        },
      },
    };
    expect(valueOf("KIR([1])", number(0), { functions })).toBe(1);
  });

  test("should let a host function evaluate another formula", () => {
    const inner = compiled("2 * 3", number(0));
    const functions = {
      İÇ: {
        parameters: [],
        result: number(0),
        evaluate: () => {
          const outcome = evaluateFormula(inner, {});
          return outcome.ok ? outcome.value : null;
        },
      },
    };
    expect(valueOf("İÇ() + İÇ()", number(0), { functions })).toBe(12);
  });
});

describe("bounded work", () => {
  test("should refuse nesting past the limit without touching the stack's end", () => {
    const opening = 4_999;
    expect(
      issuesOf("(".repeat(opening) + "1" + ")".repeat(opening), number(0))[0]
        ?.code
    ).toBe("too-deep");
    expect(issuesOf("-".repeat(9_999) + "1", number(0))[0]?.code).toBe(
      "too-deep"
    );
    expect(issuesOf("değil ".repeat(1_600) + "doğru", BOOLEAN)[0]?.code).toBe(
      "too-deep"
    );
    expect(
      issuesOf("[".repeat(5_000) + "]".repeat(5_000), BOOLEAN)[0]?.code
    ).toBe("too-deep");
    expect(
      issuesOf("MUTLAK(".repeat(1_200) + "1" + ")".repeat(1_200), number(0))[0]
        ?.code
    ).toBe("too-deep");
    expect(issuesOf(Array(5_000).fill("1").join("+"), number(0))[0]?.code).toBe(
      "too-deep"
    );
  });

  test("should refuse a text past the limit before reading it", () => {
    expect(
      elapsed(() => {
        expect(issuesOf("(".repeat(1_000_000), number(0))[0]?.code).toBe(
          "too-long"
        );
      })
    ).toBeLessThan(1_000);
  });

  test("should stop a number that grows past the precision limit at once", () => {
    // Each 30-digit factor adds about 100 bits; the limit is 512 bits a part.
    const product = Array(90).fill("9".repeat(30)).join("*");
    const products = `TOPLA(${Array(3).fill(product).join(";")})`;
    expect(products.length).toBeLessThan(10_000);
    expect(
      elapsed(() => {
        const outcome = evaluateFormula(compiled(products, number(0)), {});
        expect(outcome.ok === false && outcome.issue.code).toBe("out-of-range");
      })
    ).toBeLessThan(1_000);
    const fractions = Array.from(
      { length: 1_200 },
      (_, index) => `1/${index + 2}`
    ).join(";");
    expect(
      elapsed(() => {
        const outcome = evaluateFormula(
          compiled(`TOPLA(${fractions})`, number(2)),
          {}
        );
        expect(outcome.ok === false && outcome.issue.code).toBe("out-of-range");
      })
    ).toBeLessThan(1_000);
  });

  test("should keep huge arguments of the date functions cheap", () => {
    const huge = "9".repeat(30);
    for (const source of [
      `GÜNEKLE(TARİH(2026; 1; 1); ${huge})`,
      `AYEKLE(TARİH(2026; 1; 1); -${huge})`,
      `TARİH(${huge}; ${huge}; ${huge})`,
      `YUVARLA(1; ${huge})`,
    ]) {
      const outcome = evaluateFormula(
        compiled(source, {
          type: source.startsWith("YUVARLA") ? "number" : "date",
          scale: 0,
        } as never),
        {}
      );
      expect(outcome.ok === false && outcome.issue.code, source).toBe(
        "out-of-range"
      );
    }
  });

  test("should suggest names cheaply for a formula full of unknown ones", () => {
    const variables = Object.fromEntries(
      Array.from({ length: 1_000 }, (_, index) => [
        `x${"y".repeat(58)}${String(index).padStart(4, "0")}`,
        number(0),
      ])
    );
    // Long names that share all but their ends with every variable: the full table of each
    // pair would be 64 × 64 cells.
    const unknown = Array.from(
      { length: 150 },
      (_, index) => `x${"y".repeat(58)}z${String(index).padStart(3, "0")}`
    );
    const short = Array(3_300).fill("q").join(";");
    expect(
      elapsed(() => {
        expect(
          issuesOf(`TOPLA([${unknown.join(";")}])`, number(0), { variables })
        ).toHaveLength(150);
        expect(
          issuesOf(`TOPLA([${short}])`, number(0), { variables })
        ).toHaveLength(3_300);
      })
    ).toBeLessThan(1_500);
  });

  test("should have no loop: a formula set that reads itself is a cycle", () => {
    const outcome = compileFormulaSet({
      a: { source: "b + 1", result: number(0) },
      b: { source: "a + 1", result: number(0) },
    });
    expect(
      outcome.ok === false && outcome.issues.map(({ code }) => code)
    ).toEqual(["cycle"]);
  });
});
