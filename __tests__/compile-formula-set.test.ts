import { describe, expect, test } from "vitest";

import compileFormulaSet from "../lib/modules/compile-formula-set";
import type { CompileSetResult } from "../lib/types/formula";
import type { FormulaSetIssue } from "../lib/types/issues";
import { number, TEXT } from "./support/formula";

const AMOUNT = number(0);
const set = (sources: Record<string, string>, options = {}): CompileSetResult =>
  compileFormulaSet(
    Object.fromEntries(
      Object.entries(sources).map(([name, source]) => [
        name,
        { source, result: AMOUNT },
      ])
    ),
    options
  );
const issuesOf = (
  sources: Record<string, string>
): readonly FormulaSetIssue[] => {
  const outcome = set(sources);
  if (outcome.ok) expect.fail("the set compiled");
  return outcome.issues;
};
const rings = (sources: Record<string, string>): unknown[] =>
  issuesOf(sources).map(({ formula, start, end, message }) => [
    formula,
    start,
    end,
    /: (.*)\. /.exec(message)?.[1],
  ]);

describe("compileFormulaSet", () => {
  test("should order each formula after the formulas it reads", () => {
    const outcome = set({ toplam: "ara + kdv", kdv: "ara * 2", ara: "1" });
    expect(outcome.ok && outcome.set.order).toEqual(["ara", "kdv", "toplam"]);
  });

  test("should keep the definition order where nothing decides", () => {
    const outcome = set({ b: "1", a: "2", c: "a + b", d: "c + c + a" });
    expect(outcome.ok && outcome.set.order).toEqual(["b", "a", "c", "d"]);
  });

  test("should check every formula with the others as nullable variables of their types", () => {
    const outcome = compileFormulaSet(
      {
        etiket: { source: 'ad & ": " & kod', result: TEXT },
        kod: { source: '"K" & EĞER(BOŞMU(tutar); "-"; "+")', result: TEXT },
        tutar: { source: "boş", result: AMOUNT },
      },
      { variables: { ad: TEXT } }
    );
    expect(outcome.ok && outcome.set.formulas.etiket?.variables).toEqual([
      "ad",
      "kod",
    ]);
    expect(Object.isFrozen(outcome.ok && outcome.set)).toBe(true);
    expect(Object.isFrozen(outcome.ok && outcome.set.order)).toBe(true);
  });

  test("should read another formula by any case of its name", () => {
    const outcome = set({ AraToplam: "1", kdv: "ARATOPLAM * 2" });
    expect(outcome.ok && outcome.set.formulas.kdv?.variables).toEqual([
      "AraToplam",
    ]);
  });

  test("should allow an empty set", () => {
    expect(compileFormulaSet({})).toEqual({
      ok: true,
      set: { order: [], formulas: {} },
    });
  });

  test("should give every issue with the formula it is in, by definition order then text", () => {
    expect(
      issuesOf({ b: "x + y", a: '"t" + 1', c: "1 +" }).map(
        ({ formula, code, start }) => [formula, code, start]
      )
    ).toEqual([
      ["b", "unknown-name", 0],
      ["b", "unknown-name", 4],
      ["a", "type-mismatch", 0],
      ["c", "unexpected-end", 3],
    ]);
  });

  test("should put a cycle among a formula's other issues in the order of its text", () => {
    expect(
      issuesOf({ a: '"x" + b', b: "a" }).map(({ code, start }) => [code, start])
    ).toEqual([
      ["type-mismatch", 0],
      ["cycle", 6],
    ]);
  });
});

describe("cycles", () => {
  test("should name a formula that reads itself, once however often it does", () => {
    expect(rings({ a: "a + a" })).toEqual([["a", 0, 1, "a → a"]]);
    expect(issuesOf({ a: "a" })[0]).toEqual({
      code: "cycle",
      message:
        "Formüller birbirine dayanıyor: a → a. Döngüyü kırmak için birini değiştirin.",
      start: 0,
      end: 1,
      formula: "a",
    });
  });

  test("should name a ring at the reference that closes it, in its first formula", () => {
    expect(rings({ a: "b", b: "a" })).toEqual([["a", 0, 1, "a → b → a"]]);
    expect(rings({ a: "b + c", b: "1", c: "a" })).toEqual([
      ["a", 4, 5, "a → c → a"],
    ]);
  });

  test("should report the cycle the search closes, not every ring through it", () => {
    expect(rings({ a: "b + c", b: "c", c: "a" })).toEqual([
      ["a", 0, 1, "a → b → c → a"],
    ]);
  });

  test("should name every formula on a cycle, with its shortest ring", () => {
    // c is on a → c → d → a, which the search does not close (d is done when c reaches it).
    expect(rings({ a: "b + c", b: "d", c: "d", d: "a" })).toEqual([
      ["a", 0, 1, "a → b → d → a"],
      ["a", 4, 5, "a → c → d → a"],
    ]);
    expect(rings({ x: "1", a: "b + c", b: "d", c: "d", d: "a" })).toEqual([
      ["a", 0, 1, "a → b → d → a"],
      ["a", 4, 5, "a → c → d → a"],
    ]);
    expect(
      rings({ a: "b + c", b: "d", c: "e + d + x", e: "d", d: "a", x: "1" })
    ).toEqual([
      ["a", 0, 1, "a → b → d → a"],
      ["a", 4, 5, "a → c → d → a"],
      ["a", 4, 5, "a → c → e → d → a"],
    ]);
  });

  test("should report separate cycles separately", () => {
    expect(rings({ a: "b", b: "a", c: "d + a", d: "c" })).toEqual([
      ["a", 0, 1, "a → b → a"],
      ["c", 0, 1, "c → d → c"],
    ]);
  });

  test("should still find cycles through a formula that does not parse", () => {
    expect(rings({ a: "b", b: "a + c", c: "1 +" })).toEqual([
      ["a", 0, 1, "a → b → a"],
      ["c", 3, 3, undefined],
    ]);
  });
});

describe("a long chain of formulas", () => {
  test("should compile and order in time proportional to its length", () => {
    const definitions: Record<
      string,
      { source: string; result: typeof AMOUNT }
    > = {};
    for (let index = 0; index < 20_000; index += 1) {
      definitions[`f${index}`] = {
        source: index === 0 ? "1" : `f${index - 1} + 1`,
        result: AMOUNT,
      };
    }
    const started = performance.now();
    const outcome = compileFormulaSet(definitions);
    expect(performance.now() - started).toBeLessThan(5_000);
    expect(outcome.ok && outcome.set.order.at(-1)).toBe("f19999");
  });

  test("should find a cycle that closes over the whole chain", () => {
    const sources: Record<string, string> = {};
    for (let index = 0; index < 20_000; index += 1) {
      sources[`f${index}`] = `f${(index + 1) % 20_000}`;
    }
    const issues = issuesOf(sources);
    expect(issues).toHaveLength(1);
    expect(issues[0]?.formula).toBe("f0");
  });
});

describe("the host's mistakes", () => {
  test("should want definitions keyed by name", () => {
    expect(() => compileFormulaSet(null as never)).toThrow(
      new TypeError(
        "compileFormulaSet: definitions must be an object keyed by formula name, received null"
      )
    );
  });

  test("should want each formula as source and result", () => {
    expect(() => compileFormulaSet({ a: { result: AMOUNT } } as never)).toThrow(
      new TypeError(
        'compileFormulaSet: the formula "a" must be { source: string, result }, received object'
      )
    );
    expect(() => compileFormulaSet({ a: "1" } as never)).toThrow(
      'the formula "a" must be { source: string, result }, received "1"'
    );
    expect(() =>
      compileFormulaSet({ a: { source: "1", result: { type: "x" } } } as never)
    ).toThrow('formula: the result of the formula "a" must be');
  });

  test("should want formula names a formula can write, unlike the variables", () => {
    expect(() => set({ "ara toplam": "1" })).toThrow(
      'formula: the formula name "ara toplam" cannot be written in a formula'
    );
    expect(() => set({ tutar: "1" }, { variables: { TUTAR: AMOUNT } })).toThrow(
      new TypeError(
        'formula: "tutar" and "TUTAR" are the same name in a formula, which ignores case and accents; rename one'
      )
    );
    expect(() => set({ kdv: "1", KDV: "2" })).toThrow(
      '"KDV" and "kdv" are the same name'
    );
  });

  test("should check the environment as compileFormula does", () => {
    expect(() => compileFormulaSet({}, null as never)).toThrow(
      "formula: expected an options object, received null"
    );
  });
});
