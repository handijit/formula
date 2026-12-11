import { describe, expect, test } from "vitest";

import {
  BOOLEAN,
  compiled,
  issueOf,
  issuesOf,
  number,
  TEXT,
  valueOf,
} from "./support/formula";

const variables = { x: number(0), tutar: number(2) };

describe("precedence", () => {
  test("should multiply and divide before adding and subtracting, left to right", () => {
    expect(valueOf("1 + 2 * 3", number(0))).toBe(7);
    expect(valueOf("(1 + 2) * 3", number(0))).toBe(9);
    expect(valueOf("10 - 2 - 3", number(0))).toBe(5);
    expect(valueOf("8 / 4 / 2", number(0))).toBe(1);
    expect(valueOf("2 * 3 - 4 / 2 + 1", number(0))).toBe(5);
  });

  test("should bind a minus sign tightest", () => {
    expect(valueOf("-2 * -3", number(0))).toBe(6);
    expect(valueOf("- - 1", number(0))).toBe(1);
    expect(valueOf("-(1 + 2) * 2", number(0))).toBe(-6);
    expect(valueOf("1 - -1", number(0))).toBe(2);
  });

  test("should join text after arithmetic and before a comparison", () => {
    expect(valueOf('"x" & "y" = "xy"', BOOLEAN)).toBe(true);
    expect(issueOf('"a" & 1 + 2', TEXT)).toMatchObject({
      code: "type-mismatch",
      start: 6,
      end: 11,
    });
  });

  test("should compare before değil, değil before ve, ve before veya", () => {
    expect(valueOf("değil 1 = 2", BOOLEAN)).toBe(true);
    expect(valueOf("değil doğru ve yanlış", BOOLEAN)).toBe(false);
    expect(valueOf("doğru veya yanlış ve yanlış", BOOLEAN)).toBe(true);
    expect(valueOf("(doğru veya yanlış) ve yanlış", BOOLEAN)).toBe(false);
    expect(valueOf("1 + 1 = 2 ve 2 > 1", BOOLEAN)).toBe(true);
    expect(valueOf("değil değil doğru", BOOLEAN)).toBe(true);
  });

  test("should read keywords in any case, with or without Turkish letters", () => {
    expect(valueOf("DOĞRU VE değil YANLIŞ", BOOLEAN)).toBe(true);
    expect(valueOf("Dogru Ve Degil yanlis", BOOLEAN)).toBe(true);
    expect(valueOf("1 İÇİNDE [1] veya BOŞ = bos", BOOLEAN)).toBe(true);
  });
});

describe("comparisons", () => {
  test("should not chain", () => {
    expect(issueOf("1 < x < 5", BOOLEAN, { variables })).toEqual({
      code: "chained-comparison",
      message:
        "Karşılaştırmalar art arda yazılamaz: a < b ve b < c biçiminde yazın.",
      start: 6,
      end: 7,
    });
    expect(
      issueOf("x = 1 içinde [doğru]", BOOLEAN, { variables })
    ).toMatchObject({
      code: "chained-comparison",
      start: 6,
      end: 12,
    });
    expect(valueOf("(1 < 2) = doğru", BOOLEAN)).toBe(true);
  });
});

describe("mistakes", () => {
  test("should report an empty or blank formula over its whole text", () => {
    const empty = {
      code: "empty",
      message: "Formül boş. Bir ifade yazın; örneğin: tutar > 1000",
    };
    expect(issueOf("", BOOLEAN)).toEqual({ ...empty, start: 0, end: 0 });
    expect(issueOf(" \n\t ", BOOLEAN)).toEqual({ ...empty, start: 0, end: 4 });
  });

  test("should name a token that cannot follow", () => {
    expect(issueOf("1 2", number(0))).toEqual({
      code: "unexpected-token",
      message:
        "“2” burada beklenmiyor. İki değerin arasına bir işlem yazın: +, -, *, /, &, =, ve, veya",
      start: 2,
      end: 3,
    });
    expect(issueOf("tutar tutar", number(2), { variables })).toMatchObject({
      start: 6,
      end: 11,
    });
    expect(issueOf("(1)(2)", number(0))).toMatchObject({ start: 3, end: 4 });
    expect(issueOf('(1 "a")', number(0))).toMatchObject({
      code: "unexpected-token",
      start: 3,
      end: 6,
    });
  });

  test("should want a value where an operator or a keyword stands", () => {
    const expected = {
      code: "unexpected-token",
      message:
        "Burada bir değer bekleniyordu: sayı, metin, ad, işlev ya da parantez.",
    };
    expect(issueOf("+ 1", number(0))).toEqual({
      ...expected,
      start: 0,
      end: 1,
    });
    expect(issueOf("1 + )", number(0))).toEqual({
      ...expected,
      start: 4,
      end: 5,
    });
    expect(issueOf("ve doğru", BOOLEAN)).toEqual({
      ...expected,
      start: 0,
      end: 2,
    });
    expect(issueOf("1 içinde içinde", BOOLEAN)).toEqual({
      ...expected,
      start: 9,
      end: 15,
    });
    expect(issueOf("MAK(1;;2)", number(0))).toMatchObject({ start: 6, end: 7 });
  });

  test("should say where the text stops halfway", () => {
    expect(issueOf("1 +", number(0))).toEqual({
      code: "unexpected-end",
      message: "Formül yarım kaldı: sonuna bir değer yazın.",
      start: 3,
      end: 3,
    });
    expect(issueOf("değil", BOOLEAN)).toMatchObject({ start: 5, end: 5 });
  });

  test("should point at the parenthesis or bracket left open", () => {
    expect(issueOf("2 * (1 + 2", number(0))).toEqual({
      code: "unexpected-end",
      message: "Açılan parantez kapanmamış: ) ekleyin.",
      start: 4,
      end: 5,
    });
    expect(issueOf("MAK(1; 2", number(0))).toMatchObject({
      message: "Açılan parantez kapanmamış: ) ekleyin.",
      start: 3,
      end: 4,
    });
    expect(issueOf("1 içinde [1; 2", BOOLEAN)).toEqual({
      code: "unexpected-end",
      message: "Liste kapanmamış: ] ekleyin.",
      start: 9,
      end: 10,
    });
    expect(issueOf("(1]", number(0))).toMatchObject({
      code: "unexpected-token",
      start: 2,
      end: 3,
    });
  });

  test("should stop at the first syntax mistake", () => {
    expect(issuesOf("1 + + (", number(0))).toHaveLength(1);
  });
});

describe("limits", () => {
  test("should take 10 000 characters and refuse more, from the first one past", () => {
    const longest = "1" + " ".repeat(9_999);
    expect(valueOf(longest, number(0))).toBe(1);
    expect(issueOf(longest + " ", number(0))).toEqual({
      code: "too-long",
      message: "Formül çok uzun: en çok 10000 karakter yazılabilir.",
      start: 10_000,
      end: 10_001,
    });
  });

  test("should take 100 levels of parentheses and refuse 101 at the one too deep", () => {
    expect(valueOf("(".repeat(100) + "1" + ")".repeat(100), number(0))).toBe(1);
    expect(issueOf("(".repeat(101) + "1" + ")".repeat(101), number(0))).toEqual(
      {
        code: "too-deep",
        message:
          "Formül çok iç içe ya da işlem zinciri çok uzun: en çok 100 düzey yazılabilir. Uzun toplamlar için TOPLA(a; b; …) kullanın.",
        start: 100,
        end: 101,
      }
    );
  });

  test("should count minus signs, değil, calls and lists as levels", () => {
    // A value and 99 signs on it make a tree 100 deep; the 100th sign makes it 101.
    expect(valueOf("-".repeat(99) + "1", number(0))).toBe(-1);
    expect(issueOf("-".repeat(100) + "1", number(0))).toMatchObject({
      code: "too-deep",
      start: 0,
      end: 101,
    });
    expect(issueOf("-".repeat(101) + "1", number(0))).toMatchObject({
      code: "too-deep",
      start: 100,
      end: 101,
    });
    expect(valueOf("değil ".repeat(99) + "doğru", BOOLEAN)).toBe(false);
    expect(issueOf("değil ".repeat(101) + "doğru", BOOLEAN)).toMatchObject({
      code: "too-deep",
      start: 600,
      end: 605,
    });
    const calls = (count: number): string =>
      "MUTLAK(".repeat(count) + "1" + ")".repeat(count);
    expect(valueOf(calls(99), number(0))).toBe(1);
    expect(issueOf(calls(101), number(0)).code).toBe("too-deep");
    expect(issueOf("[".repeat(101) + "]".repeat(101), BOOLEAN).code).toBe(
      "too-deep"
    );
  });

  test("should count the depth of a long chain of operators", () => {
    const chain = (count: number): string => Array(count).fill("1").join(" + ");
    expect(valueOf(chain(100), number(0))).toBe(100);
    expect(issueOf(chain(101), number(0))).toMatchObject({
      code: "too-deep",
      start: 0,
      end: 401,
    });
    expect(issueOf(Array(101).fill("doğru").join(" ve "), BOOLEAN).code).toBe(
      "too-deep"
    );
  });

  test("should keep the depth of a part inside parentheses", () => {
    const grouped = "(" + Array(99).fill("1").join(" + ") + ")";
    expect(valueOf(`${grouped} + 1`, number(0))).toBe(100);
    expect(issueOf(`${grouped} + 1 + 1`, number(0)).code).toBe("too-deep");
  });

  test("should span the parentheses of a grouped part", () => {
    expect(issueOf('("a") + 1', number(0))).toMatchObject({
      code: "type-mismatch",
      start: 0,
      end: 5,
    });
    expect(compiled("((x))", number(0), { variables }).variables).toEqual([
      "x",
    ]);
  });
});
