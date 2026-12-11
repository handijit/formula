// Every example of the README, as written there: a README example that does not run is a bug.
import { describe, expect, test } from "vitest";

import {
  compileFormula,
  compileFormulaSet,
  evaluateFormula,
  evaluateFormulaSet,
  FORMULA_LIMITS,
} from "../lib/index";
import type { FunctionDefinition } from "../lib/index";

describe("README", () => {
  test("quick start", () => {
    const compiled = compileFormula(
      'tutar >= 1000 ve tür içinde ["fatura"; "irsaliye"]',
      {
        variables: {
          tutar: { type: "number", scale: 2, nullable: true },
          tür: { type: "text" },
        },
        result: { type: "boolean" },
      }
    );
    if (!compiled.ok) expect.fail(JSON.stringify(compiled.issues));
    expect(
      evaluateFormula(compiled.formula, { tutar: 150_000, tür: "Fatura" })
    ).toEqual({ ok: true, value: true });
    expect(
      evaluateFormula(compiled.formula, { tutar: null, tür: "Fatura" })
    ).toEqual({
      ok: true,
      value: false,
    });
  });

  test("a mistake comes back as an issue", () => {
    expect(
      compileFormula("tutr > 1000", {
        variables: { tutar: { type: "number", scale: 2 } },
        result: { type: "boolean" },
      })
    ).toEqual({
      ok: false,
      issues: [
        {
          code: "unknown-name",
          start: 0,
          end: 4,
          message:
            "“tutr” adında bir değer yok. Bunu mu demek istediniz: tutar?",
        },
      ],
    });
  });

  test("the language and the functions", () => {
    const value = (
      source: string,
      result: Parameters<typeof compileFormula>[1]["result"]
    ): unknown => {
      const outcome = compileFormula(source, {
        result,
        variables: { tutar: { type: "number", scale: 2, nullable: true } },
      });
      if (!outcome.ok) expect.fail(JSON.stringify(outcome.issues));
      const evaluated = evaluateFormula(outcome.formula, { tutar: null });
      return evaluated.ok ? evaluated.value : evaluated.issue.code;
    };
    const number0 = { type: "number", scale: 0 } as const;
    const boolean = { type: "boolean" } as const;
    expect(value('"say ""merhaba"""', { type: "text" })).toBe('say "merhaba"');
    expect(value("100 * %20", number0)).toBe(20);
    expect(
      value('"IŞIK" = "ışık" ve "İZMİR" = "izmir" ve "I" <> "i"', boolean)
    ).toBe(true);
    expect(value('"kar" <> "kâr" ve "c" < "ç" ve "ç" < "d"', boolean)).toBe(
      true
    );
    expect(value("YUVARLA(1250; -2)", number0)).toBe(1300);
    expect(value("TARİH(2026; 2; 30)", { type: "date" })).toBe("invalid-date");
    expect(
      value("AYEKLE(TARİH(2026; 1; 31); 1) = TARİH(2026; 2; 28)", boolean)
    ).toBe(true);
    expect(value("1 / 3 + 1 / 3 + 1 / 3", number0)).toBe(1);
    expect(value("2,5", number0)).toBe(3);
    expect(value("-2,5", number0)).toBe(-3);
    expect(value("tutar >= 1000", boolean)).toBe(false);
    expect(value("EĞERBOŞSA(tutar; 0)", number0)).toBe(0);
    expect(value("boş = boş", boolean)).toBe(true);
    expect(
      compileFormula("1 < x < 5", {
        variables: { x: number0 },
        result: boolean,
      })
    ).toMatchObject({ ok: false, issues: [{ code: "chained-comparison" }] });
    expect(compileFormula("MAK(1,2)", { result: number0 })).toMatchObject({
      ok: false,
      issues: [{ code: "argument-count" }],
    });
  });

  test("an approval condition", () => {
    const onay = compileFormula(
      'tutar >= 1000 ve tutar < 5000 ve "muhasebe" içinde roller',
      {
        variables: {
          tutar: { type: "number", scale: 2, nullable: true },
          tür: { type: "text", nullable: true },
          roller: { type: "list", item: { type: "text" } },
        },
        result: { type: "boolean" },
      }
    );
    if (!onay.ok) expect.fail(JSON.stringify(onay.issues));
    expect(
      evaluateFormula(onay.formula, { tutar: 150_000, roller: ["Muhasebe"] })
    ).toEqual({ ok: true, value: true });
    const kind = compileFormula('tür içinde ["fatura"]', {
      variables: { tür: { type: "text" } },
      result: { type: "boolean" },
    });
    if (!kind.ok) expect.fail(JSON.stringify(kind.issues));
    expect(evaluateFormula(kind.formula, { tür: "Fatura" })).toEqual({
      ok: true,
      value: true,
    });
  });

  test("a reminder condition", () => {
    const reminder = compileFormula(
      "GÜNFARKI(BUGÜN(); vade) <= 3 ve değil ödendi",
      {
        variables: { vade: { type: "date" }, ödendi: { type: "boolean" } },
        result: { type: "boolean" },
      }
    );
    if (!reminder.ok) expect.fail(JSON.stringify(reminder.issues));
    expect(
      evaluateFormula(
        reminder.formula,
        { vade: "2026-11-14", ödendi: false },
        { today: "2026-11-12" }
      )
    ).toEqual({ ok: true, value: true });
  });

  test("a price and a commission rule", () => {
    const price = compileFormula(
      "YUVARLA(liste_fiyatı * (1 - iskonto / 100); 2)",
      {
        variables: {
          liste_fiyatı: { type: "number", scale: 4 },
          iskonto: { type: "number", scale: 2 },
        },
        result: { type: "number", scale: 4 },
      }
    );
    if (!price.ok) expect.fail(JSON.stringify(price.issues));
    expect(
      evaluateFormula(price.formula, { liste_fiyatı: 1_234_500, iskonto: 1250 })
    ).toEqual({ ok: true, value: 1_080_200 });

    const commission = compileFormula(
      "EĞER(ciro >= 100000; ciro * %3; ciro * %2)",
      {
        variables: { ciro: { type: "number", scale: 2 } },
        result: { type: "number", scale: 2 },
      }
    );
    if (!commission.ok) expect.fail(JSON.stringify(commission.issues));
    expect(evaluateFormula(commission.formula, { ciro: 20_000_000 })).toEqual({
      ok: true,
      value: 600_000,
    });
  });

  test("a quotation's calculation template", () => {
    const money = { type: "number", scale: 2 } as const;
    const template = compileFormulaSet(
      {
        toplam: { source: "ara_toplam + kdv", result: money },
        kdv: { source: "ara_toplam * kdv_oranı / 100", result: money },
        ara_toplam: { source: "miktar * birim_fiyat", result: money },
      },
      {
        variables: {
          miktar: { type: "number", scale: 4 },
          birim_fiyat: { type: "number", scale: 4 },
          kdv_oranı: { type: "number", scale: 2 },
        },
      }
    );
    if (!template.ok) expect.fail(JSON.stringify(template.issues));
    expect(template.set.order).toEqual(["ara_toplam", "kdv", "toplam"]);
    expect(
      evaluateFormulaSet(template.set, {
        miktar: 25_000,
        birim_fiyat: 123_456,
        kdv_oranı: 2000,
      })
    ).toEqual({
      ok: true,
      values: { ara_toplam: 3086, kdv: 617, toplam: 3703 },
    });

    const ring = compileFormulaSet({
      a: { source: "b", result: money },
      b: { source: "a", result: money },
    });
    expect(ring.ok === false && ring.issues[0]?.message).toBe(
      "Formüller birbirine dayanıyor: a → b → a. Döngüyü kırmak için birini değiştirin."
    );
  });

  test("a host function", () => {
    const addWorkdays = (day: string, count: number): string =>
      count === 5 ? "2026-11-19" : day;
    const functions = {
      İŞGÜNÜEKLE: {
        parameters: [{ type: "date" }, { type: "number", scale: 0 }],
        result: { type: "date" },
        summary: "Tarihe resmî tatilleri atlayarak iş günü ekler.",
        evaluate: ([day, count]) => addWorkdays(day as string, count as number),
      },
    } as const satisfies Record<string, FunctionDefinition>;
    const compiled = compileFormula("İŞGÜNÜEKLE(BUGÜN(); 5)", {
      functions,
      result: { type: "date" },
    });
    if (!compiled.ok) expect.fail(JSON.stringify(compiled.issues));
    expect(
      evaluateFormula(compiled.formula, {}, { today: "2026-11-12" })
    ).toEqual({
      ok: true,
      value: "2026-11-19",
    });
  });

  test("a formula editor", () => {
    const outcome = compileFormula("1 +", {
      result: { type: "number", scale: 0 },
    });
    expect(outcome.ok === false && outcome.issues[0]).toMatchObject({
      start: 3,
      end: 3,
    });
    expect(FORMULA_LIMITS).toEqual({
      sourceLength: 10_000,
      depth: 100,
      digits: 30,
      nameLength: 64,
      scale: 20,
    });
  });

  test("migrating: the name fold drops every combining mark", () => {
    const outcome = compileFormula("tu᷄tar", {
      variables: { tutar: { type: "number", scale: 0 } },
      result: { type: "number", scale: 0 },
    });
    expect(outcome.ok && outcome.formula.variables).toEqual(["tutar"]);
  });
});
