import { describe, expect, test } from "vitest";

import { evaluationIssueOf, number, valueOf } from "./support/formula";

const BIG = "99999999999999999999"; // 20 digits, about 2^66.4

describe("exact numbers", () => {
  test("should keep fractions exact through a chain of operations", () => {
    expect(valueOf("1 / 3 * 3", number(0))).toBe(1);
    expect(valueOf("1 / 3 + 1 / 3 + 1 / 3", number(15))).toBe(10 ** 15);
    expect(valueOf("(1 / 7) * 7 - 1", number(20))).toBe(0);
  });

  test("should round once, half away from zero, at the result's scale", () => {
    expect(valueOf("1 / 3", number(4))).toBe(3333);
    expect(valueOf("2 / 3", number(4))).toBe(6667);
    expect(valueOf("-2 / 3", number(4))).toBe(-6667);
    expect(valueOf("0,125", number(2))).toBe(13);
    expect(valueOf("-0,125", number(2))).toBe(-13);
    expect(valueOf("2,5", number(0))).toBe(3);
    expect(valueOf("-2,5", number(0))).toBe(-3);
    // 0,005 + 0,005 rounded once is 0,01; rounded each time it would be 0,02.
    expect(valueOf("0,005 + 0,005", number(2))).toBe(1);
  });

  test("should read a variable at its scale", () => {
    const variables = {
      fiyat: number(4),
      adet: number(0),
      oran: number(6),
    };
    expect(
      valueOf("fiyat * adet", number(2), {
        variables,
        values: { fiyat: 123_456, adet: 3, oran: 0 },
      })
    ).toBe(3704); // 12,3456 * 3 = 37,0368
    expect(
      valueOf("oran", number(2), {
        variables,
        values: { fiyat: 0, adet: 0, oran: 34_123_456 },
      })
    ).toBe(3412);
  });

  test("should give a result at scale 0 to 20", () => {
    expect(valueOf("12,3456", number(0))).toBe(12);
    expect(valueOf("12,3456", number(4))).toBe(123_456);
    expect(valueOf("0,00000000000000000001", number(20))).toBe(1);
    expect(valueOf("-0,000000000000000000005", number(20))).toBe(-1);
  });

  test("should keep a negative divisor's sign on the quotient", () => {
    expect(valueOf("1 / -4", number(2))).toBe(-25);
    expect(valueOf("-1 / -4", number(2))).toBe(25);
  });
});

describe("issues", () => {
  test("should stop at a division by zero, at the divisor", () => {
    expect(evaluationIssueOf("10 / (1 - 1)", number(0))).toEqual({
      code: "division-by-zero",
      message:
        "Sıfıra bölünemez: bölen sıfır oldu. Böleni EĞER ile denetleyin: EĞER(adet = 0; 0; tutar / adet)",
      start: 5,
      end: 12,
    });
  });

  test("should refuse a result past the safe integer range at its scale", () => {
    expect(valueOf("9007199254740991", number(0))).toBe(
      Number.MAX_SAFE_INTEGER
    );
    expect(valueOf("-9007199254740991", number(0))).toBe(
      -Number.MAX_SAFE_INTEGER
    );
    expect(evaluationIssueOf("9007199254740992", number(0))).toEqual({
      code: "out-of-range",
      message: "Sonuç çok büyük: saklanabilecek en büyük sayıyı aşıyor.",
      start: 0,
      end: 16,
    });
    expect(evaluationIssueOf("-90071992547409,92", number(2)).code).toBe(
      "out-of-range"
    );
    expect(evaluationIssueOf("1", number(20)).code).toBe("out-of-range");
  });

  test("should refuse a number past the precision limit where it grows", () => {
    const product = Array(26).fill(BIG).join(" * "); // about 2^1726
    const issue = evaluationIssueOf(`1 + ${product}`, number(0));
    expect(issue).toMatchObject({
      code: "out-of-range",
      message:
        "Ara sonuç çok büyük ya da çok hassas. Hesabı bölerek yazın ya da ara sonucu YUVARLA ile yuvarlayın.",
      start: 4,
    });
    // 2^512 is reached by the eighth factor: the issue spans the first eight.
    expect(issue.end).toBe(4 + 8 * BIG.length + 7 * 3);
  });

  test("should refuse a fraction whose denominator outgrows the limit", () => {
    const quotient = `1 / ${Array(26).fill(BIG).join(" / ")}`;
    expect(evaluationIssueOf(quotient, number(0)).code).toBe("out-of-range");
  });

  test("should refuse a sum of fractions that outgrows the limit, at the call", () => {
    const fractions = Array.from(
      { length: 400 },
      (_, index) => `1 / ${index + 2}`
    );
    expect(
      evaluationIssueOf(`TOPLA(${fractions.join("; ")})`, number(2))
    ).toMatchObject({ code: "out-of-range", start: 0 });
  });
});
