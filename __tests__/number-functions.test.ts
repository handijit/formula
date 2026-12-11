import { describe, expect, test } from "vitest";

import type { ScalarType } from "../lib/types/values";
import {
  BOOLEAN,
  DATE,
  evaluationIssueOf,
  issueOf,
  issuesOf,
  number,
  TEXT,
  valueOf,
} from "./support/formula";

const variables = {
  tutar: { type: "number", scale: 2, nullable: true },
  liste: { type: "list", item: { type: "number", scale: 2 } },
  adlar: { type: "list", item: { type: "text" } },
} as const;
const run = (
  source: string,
  result: ScalarType = number(2),
  values = {}
): unknown =>
  valueOf(source, result, {
    variables,
    values: { tutar: null, liste: [150, 250], adlar: [], ...values },
  });

describe("YUVARLA", () => {
  test("should round half away from zero to the given decimals", () => {
    expect(run("YUVARLA(2,5; 0)")).toBe(300);
    expect(run("YUVARLA(-2,5; 0)")).toBe(-300);
    expect(run("YUVARLA(1,005; 2)", number(3))).toBe(1010);
    expect(run("YUVARLA(1 / 3; 4) * 3", number(4))).toBe(9999);
    expect(run("YUVARLA(2 / 3; 20) - 0,66666666666666666667", number(20))).toBe(
      0
    );
  });

  test("should round to tens and hundreds with negative decimals", () => {
    expect(run("YUVARLA(1250; -2)", number(0))).toBe(1300);
    expect(run("YUVARLA(-1249; -2)", number(0))).toBe(-1200);
    expect(run("YUVARLA(5; -15)", number(0))).toBe(0);
  });

  test("should round before the rest of the formula", () => {
    // 0,005 * 3: rounded first to 0,01 * 3 = 0,03, else 0,015 rounds to 0,02.
    expect(run("YUVARLA(0,005; 2) * 3")).toBe(3);
    expect(run("0,005 * 3")).toBe(2);
  });

  test("should take decimals from -15 to 20, whole", () => {
    expect(evaluationIssueOf("YUVARLA(1; 21)", number(0))).toEqual({
      code: "out-of-range",
      message: "YUVARLA işlevi en az -15, en çok 20 hane alır.",
      start: 11,
      end: 13,
    });
    expect(evaluationIssueOf("YUVARLA(1; -16)", number(0)).start).toBe(11);
    expect(evaluationIssueOf("YUVARLA(1; 0,5)", number(0))).toEqual({
      code: "not-integer",
      message: "YUVARLA işlevinin 2. değeri tam sayı olmalı.",
      start: 11,
      end: 14,
    });
  });

  test("should give boş for a blank value or decimals", () => {
    expect(run("YUVARLA(tutar; 2)")).toBeNull();
    expect(run("YUVARLA(1; boş)")).toBeNull();
  });
});

describe("MUTLAK", () => {
  test("should drop the sign", () => {
    expect(run("MUTLAK(-5)", number(0))).toBe(5);
    expect(run("MUTLAK(5)", number(0))).toBe(5);
    expect(run("MUTLAK(0)", number(0))).toBe(0);
    expect(run("MUTLAK(-1 / 3)", number(4))).toBe(3333);
  });
});

describe("MİN and MAK", () => {
  test("should give the smallest and the largest number", () => {
    expect(run("MİN(3; 1; 2)", number(0))).toBe(1);
    expect(run("MAK(3; 1; 2)", number(0))).toBe(3);
    expect(run("MIN(-1; 1 / 3)", number(2))).toBe(-100);
    expect(run("mak(1; 1)", number(0))).toBe(1);
  });

  test("should order text and days", () => {
    expect(run('MİN("d"; "ç"; "c")', TEXT)).toBe("c");
    expect(run('MAK("Ç"; "c")', TEXT)).toBe("Ç");
    expect(run('MAK("ab"; "AB")', TEXT)).toBe("ab");
    expect(run("MAK(TARİH(2026; 1; 2); TARİH(2025; 12; 31))", DATE)).toBe(
      "2026-01-02"
    );
    expect(run("MİN(TARİH(2026; 1; 2); TARİH(2025; 12; 31))", DATE)).toBe(
      "2025-12-31"
    );
  });

  test("should give boş when a value is blank", () => {
    expect(run("MİN(1; tutar)")).toBeNull();
    expect(run("MAK(boş; boş)")).toBeNull();
  });

  test("should want values of one ordered type", () => {
    expect(issueOf("MİN(doğru; 1)", number(0))).toEqual({
      code: "type-mismatch",
      message:
        "MİN işlevinin 1. değeri sayı, metin ya da tarih olmalı; burada mantıksal değer (doğru ya da yanlış) var.",
      start: 4,
      end: 9,
    });
    expect(issueOf('MAK(1; "a")', number(0))).toEqual({
      code: "type-mismatch",
      message: "MAK işlevinin değerleri aynı türde olmalı: sayı ile metin.",
      start: 7,
      end: 10,
    });
    expect(issueOf("MAK(1; [1])", number(0), { variables }).message).toBe(
      "MAK işlevinin 2. değeri sayı, metin ya da tarih olmalı; burada sayı listesi var."
    );
    expect(issueOf("MAK(1; [])", number(0)).message).toContain(
      "burada liste var"
    );
    // One mistake keeps the rest quiet, a blank or a broken part fits anything.
    expect(issuesOf('MAK(1; "a"; doğru; "b")', number(0))).toHaveLength(2);
    expect(issuesOf('MAK(1; "a"; 2)', number(0))).toHaveLength(1);
    expect(
      issuesOf("MAK(boş; x; 1)", number(0)).map(({ code }) => code)
    ).toEqual(["unknown-name"]);
  });
});

describe("TOPLA", () => {
  test("should add numbers and lists of numbers", () => {
    expect(run("TOPLA(1; 2; 3)", number(0))).toBe(6);
    expect(run("TOPLA(liste; 1)")).toBe(500);
    expect(run("TOPLA([1; 2]; [])", number(0))).toBe(3);
    expect(run("TOPLA([])", number(0))).toBe(0);
  });

  test("should add what + would nest too deep", () => {
    const terms = Array(1000).fill("1").join("; ");
    expect(run(`TOPLA(${terms})`, number(0))).toBe(1000);
  });

  test("should give boş when a value is blank", () => {
    expect(run("TOPLA(1; tutar)")).toBeNull();
  });

  test("should want numbers or lists of numbers", () => {
    expect(
      issuesOf('TOPLA(1; "a"; adlar)', number(0), { variables })[0]?.message
    ).toBe(
      "TOPLA işlevinin 2. değeri sayı ya da sayı listesi olmalı; burada metin var."
    );
    expect(
      issuesOf('TOPLA(1; "a"; adlar)', number(0), { variables })
    ).toHaveLength(2);
    expect(issuesOf("TOPLA(doğru)", BOOLEAN)).toHaveLength(2);
  });
});
