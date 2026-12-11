import { describe, expect, test } from "vitest";

import BUILTIN_FUNCTIONS from "../lib/modules/builtin-functions";

describe("BUILTIN_FUNCTIONS", () => {
  test("should list every function in the order an editor shows them", () => {
    expect(BUILTIN_FUNCTIONS.map(({ name }) => name)).toEqual([
      "EĞER",
      "BOŞMU",
      "EĞERBOŞSA",
      "YUVARLA",
      "MUTLAK",
      "MİN",
      "MAK",
      "TOPLA",
      "UZUNLUK",
      "İÇERİR",
      "BUGÜN",
      "TARİH",
      "YIL",
      "AY",
      "GÜN",
      "GÜNEKLE",
      "AYEKLE",
      "AYSONU",
      "GÜNFARKI",
      "HAFTANINGÜNÜ",
    ]);
  });

  test("should give each a signature and a Turkish summary, and nothing else", () => {
    expect(BUILTIN_FUNCTIONS[0]).toEqual({
      name: "EĞER",
      signature: "EĞER(koşul; doğruysa; yanlışsa)",
      summary:
        "Koşul doğruysa ikinci değeri, değilse üçüncüsünü verir; boş koşul yanlış sayılır. Yalnız seçilen değer hesaplanır.",
    });
    expect(
      BUILTIN_FUNCTIONS.find(({ name }) => name === "MAK")?.signature
    ).toBe("MAK(değer1; değer2; …)");
    expect(
      BUILTIN_FUNCTIONS.find(({ name }) => name === "YIL")?.signature
    ).toBe("YIL(tarih)");
    for (const entry of BUILTIN_FUNCTIONS) {
      expect(Object.keys(entry)).toEqual(["name", "signature", "summary"]);
      expect(entry.summary.endsWith(".") || entry.summary.endsWith(")")).toBe(
        true
      );
    }
  });

  test("should be frozen through and through", () => {
    expect(Object.isFrozen(BUILTIN_FUNCTIONS)).toBe(true);
    expect(BUILTIN_FUNCTIONS.every((entry) => Object.isFrozen(entry))).toBe(
      true
    );
  });
});
