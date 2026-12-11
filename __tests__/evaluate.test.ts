import { describe, expect, test } from "vitest";

import evaluateFormula from "../lib/modules/evaluate-formula";
import type { ScalarType } from "../lib/types/values";
import {
  BOOLEAN,
  compiled,
  DATE,
  number,
  TEXT,
  valueOf,
} from "./support/formula";

const variables = {
  tutar: { type: "number", scale: 2, nullable: true },
  adet: { type: "number", scale: 0 },
  tür: { type: "text", nullable: true },
  açık: { type: "boolean", nullable: true },
  vade: { type: "date", nullable: true },
  liste: { type: "list", item: { type: "number", scale: 0 }, nullable: true },
  adlar: { type: "list", item: { type: "text" } },
} as const;
const blank = {
  tutar: null,
  adet: 0,
  tür: null,
  açık: null,
  vade: null,
  liste: null,
  adlar: [],
};
const run = (
  source: string,
  result: ScalarType = BOOLEAN,
  values = {}
): unknown =>
  valueOf(source, result, { variables, values: { ...blank, ...values } });

describe("boş", () => {
  test("should flow through arithmetic, a minus sign, & and a function", () => {
    expect(run("tutar + 1", number(2))).toBeNull();
    expect(run("1 * tutar", number(2))).toBeNull();
    expect(run("tutar / 0", number(2))).toBeNull();
    expect(run("-tutar", number(2))).toBeNull();
    expect(run('tür & "a"', TEXT)).toBeNull();
    expect(run('"a" & tür', TEXT)).toBeNull();
    expect(run("MUTLAK(tutar)", number(2))).toBeNull();
  });

  test("should make a size comparison false", () => {
    for (const operator of ["<", "<=", ">", ">="]) {
      expect(run(`tutar ${operator} 1000`)).toBe(false);
      expect(run(`1000 ${operator} tutar`)).toBe(false);
    }
  });

  test("should be a value of its own for = and <>", () => {
    expect(run("tutar = boş")).toBe(true);
    expect(run("tutar <> boş")).toBe(false);
    expect(run("tutar = 1")).toBe(false);
    expect(run("tutar <> 1")).toBe(true);
    expect(run("tutar = 1", BOOLEAN, { tutar: 100 })).toBe(true);
    expect(run("boş = boş")).toBe(true);
  });

  test("should count as false for ve, veya and değil", () => {
    expect(run("açık ve doğru")).toBe(false);
    expect(run("açık veya doğru")).toBe(true);
    expect(run("açık veya yanlış")).toBe(false);
    expect(run("değil açık")).toBe(true);
  });

  test("should make içinde false on either side", () => {
    expect(run("tutar içinde [1]")).toBe(false);
    expect(run("1 içinde liste")).toBe(false);
  });

  test("should make a list with a blank in it blank", () => {
    expect(run("TOPLA([1; tutar])", number(2))).toBeNull();
    expect(run("1 içinde [1; tutar]")).toBe(false);
  });

  test("should come back as null", () => {
    expect(run("tutar", number(2))).toBeNull();
    expect(run("tür", TEXT)).toBeNull();
    expect(run("vade", DATE)).toBeNull();
    expect(run("açık")).toBeNull();
  });
});

describe("comparisons", () => {
  test("should compare numbers by value", () => {
    expect(run("0,5 = 1 / 2")).toBe(true);
    expect(run("-1 < 0 ve 2 >= 2 ve 2 <= 2 ve 3 > 2 ve 1 <> 2")).toBe(true);
    expect(run("1 / 3 < 0,3334 ve 1 / 3 > 0,3333")).toBe(true);
  });

  test("should compare days by date", () => {
    const vade = { vade: "2026-11-14" };
    expect(run("vade = TARİH(2026; 11; 14)", BOOLEAN, vade)).toBe(true);
    expect(run("vade < TARİH(2026; 11; 15)", BOOLEAN, vade)).toBe(true);
    expect(run("vade > TARİH(2026; 11; 13)", BOOLEAN, vade)).toBe(true);
    expect(run("vade <= TARİH(2026; 11; 14)", BOOLEAN, vade)).toBe(true);
    expect(run("vade <> TARİH(2026; 11; 14)", BOOLEAN, vade)).toBe(false);
  });

  test("should compare booleans for equality", () => {
    expect(run("doğru = doğru ve doğru <> yanlış")).toBe(true);
    expect(run("açık = yanlış", BOOLEAN, { açık: false })).toBe(true);
  });

  test("should compare text without regard to case, by the Turkish rule", () => {
    expect(run('"IŞIK" = "ışık"')).toBe(true);
    expect(run('"İZMİR" = "izmir"')).toBe(true);
    expect(run('"I" = "i"')).toBe(false);
    expect(run('"kar" = "kâr"')).toBe(false);
    // Composed and decomposed "ö" are one letter.
    expect(run('"ö" = "ö"')).toBe(true);
  });

  test("should order text alphabetically, the Turkish way", () => {
    expect(run('"c" < "ç" ve "ç" < "d"')).toBe(true);
    expect(run('"ı" < "i" ve "i" < "j"')).toBe(true);
    expect(run('"Ali" < "ayşe" ve "ZEYNEP" > "veli"')).toBe(true);
    expect(run('"kar" < "kâr"')).toBe(true);
    expect(run('"ab" < "abc" ve "abc" >= "ABC"')).toBe(true);
  });

  test("should keep <= and >= together meaning = for text the alphabet calls equal", () => {
    // A zero-width space weighs nothing in the alphabetical order, but the texts differ.
    expect(run('"a​b" = "ab"')).toBe(false);
    expect(run('"a​b" <= "ab"')).toBe(false);
    expect(run('"a​b" > "ab"')).toBe(true);
    expect(run('"ab" < "a​b"')).toBe(true);
  });
});

describe("ve, veya and EĞER", () => {
  test("should evaluate the right side only when it decides", () => {
    expect(run("adet <> 0 ve 10 / adet > 5")).toBe(false);
    expect(run("adet = 0 veya 10 / adet > 5")).toBe(true);
    expect(run("adet <> 0 ve 10 / adet > 5", BOOLEAN, { adet: 1 })).toBe(true);
    expect(run("yanlış veya doğru")).toBe(true);
    expect(run("doğru ve doğru")).toBe(true);
  });

  test("should evaluate only the branch EĞER picks", () => {
    expect(run("EĞER(adet = 0; 0; 10 / adet)", number(0))).toBe(0);
    expect(run("EĞER(adet = 0; 10 / adet; 1)", number(0), { adet: 5 })).toBe(1);
  });
});

describe("içinde", () => {
  test("should find a value in a list of its type", () => {
    expect(
      run('tür içinde ["fatura"; "irsaliye"]', BOOLEAN, { tür: "Fatura" })
    ).toBe(true);
    expect(run('tür içinde ["fatura"]', BOOLEAN, { tür: "fiş" })).toBe(false);
    expect(
      run('"Muhasebe" içinde adlar', BOOLEAN, { adlar: ["muhasebe"] })
    ).toBe(true);
    expect(run("2 içinde [1; 2,0]")).toBe(true);
    expect(run("1 içinde []")).toBe(false);
    expect(
      run("TARİH(2026; 1; 1) içinde [vade]", BOOLEAN, { vade: "2026-01-01" })
    ).toBe(true);
  });
});

describe("variables", () => {
  test("should read each variable once per evaluation", () => {
    let reads = 0;
    const values = {
      get adet(): number {
        reads += 1;
        return 2;
      },
    };
    const formula = compiled("adet * adet + adet", number(0), { variables });
    expect(evaluateFormula(formula, values)).toEqual({ ok: true, value: 6 });
    expect(reads).toBe(1);
  });

  test("should ignore values the formula does not read", () => {
    const formula = compiled("adet", number(0), { variables });
    expect(
      evaluateFormula(formula, { adet: 4, tutar: "x", other: {} } as never)
    ).toEqual({ ok: true, value: 4 });
  });

  test("should evaluate any number of times with other values", () => {
    const formula = compiled("adet * 2", number(0), { variables });
    expect(evaluateFormula(formula, { adet: 1 })).toEqual({
      ok: true,
      value: 2,
    });
    expect(evaluateFormula(formula, { adet: 5 })).toEqual({
      ok: true,
      value: 10,
    });
  });
});
