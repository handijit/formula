import { describe, expect, test } from "vitest";

import evaluateFormula from "../lib/modules/evaluate-formula";
import {
  compiled,
  DATE,
  evaluationIssueOf,
  number,
  valueOf,
} from "./support/formula";

const variables = {
  vade: { type: "date", nullable: true },
  gün: { type: "number", scale: 0 },
} as const;
const run = (
  source: string,
  result: Parameters<typeof valueOf>[1] = DATE,
  values: { vade?: string | null; gün?: number } = {},
  today?: string
): unknown =>
  valueOf(source, result, {
    variables,
    values: { vade: null, gün: 0, ...values },
    ...(today === undefined ? {} : { today }),
  });

describe("BUGÜN", () => {
  test("should give the host's today", () => {
    expect(run("BUGÜN()", DATE, {}, "2026-11-12")).toBe("2026-11-12");
    expect(compiled("BUGUN()", DATE).usesToday).toBe(true);
    expect(compiled("TARİH(2026; 1; 1)", DATE).usesToday).toBe(false);
  });
});

describe("TARİH", () => {
  test("should make a day of a year, a month and a day", () => {
    expect(run("TARİH(2026; 11; 12)")).toBe("2026-11-12");
    expect(run("TARİH(1; 1; 1)")).toBe("0001-01-01");
    expect(run("TARİH(9999; 12; 31)")).toBe("9999-12-31");
    expect(run("TARİH(2024; 2; 29)")).toBe("2024-02-29");
    expect(run("TARİH(2026; 1; boş)")).toBeNull();
  });

  test("should refuse a day that does not exist, never roll it over", () => {
    expect(evaluationIssueOf("TARİH(2026; 2; 29)", DATE)).toEqual({
      code: "invalid-date",
      message:
        "Böyle bir gün yok: 29.2.2026. Ay 1 ile 12, gün 1 ile ayın son günü arasında olmalı.",
      start: 0,
      end: 18,
    });
    expect(evaluationIssueOf("TARİH(2026; 13; 1)", DATE).code).toBe(
      "invalid-date"
    );
    expect(evaluationIssueOf("TARİH(2026; 0; 1)", DATE).code).toBe(
      "invalid-date"
    );
    expect(evaluationIssueOf("TARİH(2026; 4; 0)", DATE).code).toBe(
      "invalid-date"
    );
    expect(evaluationIssueOf("TARİH(2026; 4; 31)", DATE).code).toBe(
      "invalid-date"
    );
  });

  test("should keep the years 1 to 9999", () => {
    expect(evaluationIssueOf("TARİH(0; 1; 1)", DATE)).toEqual({
      code: "out-of-range",
      message: "Tarih 1 ile 9999 yıllarının dışına çıkıyor.",
      start: 0,
      end: 14,
    });
    expect(evaluationIssueOf("TARİH(10000; 1; 1)", DATE).code).toBe(
      "out-of-range"
    );
  });

  test("should want whole numbers, each named by its place", () => {
    expect(evaluationIssueOf("TARİH(2026,5; 1; 1)", DATE)).toEqual({
      code: "not-integer",
      message: "TARİH işlevinin 1. değeri tam sayı olmalı.",
      start: 6,
      end: 12,
    });
    expect(evaluationIssueOf("TARİH(2026; 1 / 2; 1)", DATE).message).toBe(
      "TARİH işlevinin 2. değeri tam sayı olmalı."
    );
    expect(evaluationIssueOf("TARİH(2026; 1; 1,5)", DATE).message).toBe(
      "TARİH işlevinin 3. değeri tam sayı olmalı."
    );
  });
});

describe("YIL, AY and GÜN", () => {
  test("should give the parts of a day", () => {
    const vade = { vade: "2026-03-09" };
    expect(run("YIL(vade)", number(0), vade)).toBe(2026);
    expect(run("AY(vade)", number(0), vade)).toBe(3);
    expect(run("GÜN(vade)", number(0), vade)).toBe(9);
    expect(run("YIL(vade)", number(0))).toBeNull();
  });
});

describe("GÜNEKLE", () => {
  test("should move a day by whole days, back when negative", () => {
    expect(run("GÜNEKLE(TARİH(2026; 12; 31); 1)")).toBe("2027-01-01");
    expect(run("GÜNEKLE(TARİH(2024; 3; 1); -1)")).toBe("2024-02-29");
    expect(run("GÜNEKLE(TARİH(2026; 3; 29); 0)")).toBe("2026-03-29");
    expect(run("GÜNEKLE(TARİH(1; 1; 1); 3652058)")).toBe("9999-12-31");
  });

  test("should keep the years 1 to 9999", () => {
    expect(
      evaluationIssueOf("GÜNEKLE(TARİH(9999; 12; 31); 1)", DATE)
    ).toMatchObject({
      code: "out-of-range",
      start: 0,
      end: 31,
    });
    expect(evaluationIssueOf("GÜNEKLE(TARİH(1; 1; 1); -1)", DATE).code).toBe(
      "out-of-range"
    );
    // Past any span of the calendar the step is refused before it is taken.
    expect(
      evaluationIssueOf("GÜNEKLE(TARİH(1; 1; 1); 3652060)", DATE).code
    ).toBe("out-of-range");
    expect(
      evaluationIssueOf(`GÜNEKLE(TARİH(9999; 1; 1); -${"9".repeat(30)})`, DATE)
        .code
    ).toBe("out-of-range");
  });

  test("should want whole days", () => {
    expect(
      evaluationIssueOf("GÜNEKLE(TARİH(2026; 1; 1); 0,5)", DATE).message
    ).toBe("GÜNEKLE işlevinin 2. değeri tam sayı olmalı.");
  });
});

describe("AYEKLE", () => {
  test("should move by months, keeping the day inside the month", () => {
    expect(run("AYEKLE(TARİH(2026; 1; 31); 1)")).toBe("2026-02-28");
    expect(run("AYEKLE(TARİH(2024; 1; 31); 1)")).toBe("2024-02-29");
    expect(run("AYEKLE(TARİH(2026; 11; 15); 2)")).toBe("2027-01-15");
    expect(run("AYEKLE(TARİH(2026; 1; 15); -1)")).toBe("2025-12-15");
    expect(run("AYEKLE(TARİH(2026; 3; 31); -13)")).toBe("2025-02-28");
    expect(run("AYEKLE(TARİH(1; 1; 1); 119987)")).toBe("9999-12-01");
  });

  test("should keep the years 1 to 9999", () => {
    expect(evaluationIssueOf("AYEKLE(TARİH(1; 1; 1); -1)", DATE).code).toBe(
      "out-of-range"
    );
    expect(evaluationIssueOf("AYEKLE(TARİH(9999; 12; 1); 1)", DATE).code).toBe(
      "out-of-range"
    );
    expect(
      evaluationIssueOf(`AYEKLE(TARİH(2026; 1; 1); ${"9".repeat(30)})`, DATE)
        .code
    ).toBe("out-of-range");
  });
});

describe("AYSONU", () => {
  test("should give the last day of the month", () => {
    expect(run("AYSONU(TARİH(2024; 2; 10))")).toBe("2024-02-29");
    expect(run("AYSONU(TARİH(2100; 2; 1))")).toBe("2100-02-28");
    expect(run("AYSONU(TARİH(2026; 12; 31))")).toBe("2026-12-31");
  });
});

describe("GÜNFARKI", () => {
  test("should count the days from the first day to the second", () => {
    expect(
      run("GÜNFARKI(TARİH(2026; 1; 1); TARİH(2027; 1; 1))", number(0))
    ).toBe(365);
    expect(
      run("GÜNFARKI(TARİH(2026; 3; 31); TARİH(2026; 3; 1))", number(0))
    ).toBe(-30);
    expect(run("GÜNFARKI(vade; vade)", number(0), { vade: "2026-03-29" })).toBe(
      0
    );
  });
});

describe("HAFTANINGÜNÜ", () => {
  test("should number the weekday from Monday 1 to Sunday 7", () => {
    expect(run("HAFTANINGÜNÜ(TARİH(2026; 11; 9))", number(0))).toBe(1);
    expect(run("HAFTANINGÜNÜ(TARİH(2026; 11; 15))", number(0))).toBe(7);
    expect(run("HAFTANINGUNU(TARİH(1; 1; 1))", number(0))).toBe(1);
  });
});

describe("a reminder condition", () => {
  test("should read today and a due day", () => {
    const formula = compiled(
      "GÜNFARKI(BUGÜN(); vade) <= 3",
      { type: "boolean" },
      {
        variables,
      }
    );
    expect(
      evaluateFormula(
        formula,
        { vade: "2026-11-14", gün: 0 },
        { today: "2026-11-12" }
      )
    ).toEqual({ ok: true, value: true });
  });
});
