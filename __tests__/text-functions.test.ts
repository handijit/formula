import { describe, expect, test } from "vitest";

import type { ScalarType } from "../lib/types/values";
import { BOOLEAN, number, TEXT, valueOf } from "./support/formula";

const variables = { ad: { type: "text", nullable: true } } as const;
const run = (
  source: string,
  result: ScalarType = number(0),
  ad: string | null = null
): unknown => valueOf(source, result, { variables, values: { ad } });

describe("UZUNLUK", () => {
  test("should count code points after composition", () => {
    expect(run('UZUNLUK("çağrı")')).toBe(5);
    expect(run('UZUNLUK("")')).toBe(0);
    expect(run('UZUNLUK("ö")')).toBe(1);
    expect(run('UZUNLUK("𝐀😀")')).toBe(2);
    // A family emoji joins three people with two joiners: five code points.
    expect(run('UZUNLUK("👨‍👩‍👧")')).toBe(5);
  });

  test("should give boş for blank text", () => {
    expect(run("UZUNLUK(ad)")).toBeNull();
  });
});

describe("İÇERİR", () => {
  test("should find text without regard to case, by the Turkish rule", () => {
    expect(run('İÇERİR("İZMİR ŞUBESİ"; "izmir")', BOOLEAN)).toBe(true);
    expect(run('İÇERİR("IŞIK"; "ışı")', BOOLEAN)).toBe(true);
    expect(run('İÇERİR("Isparta"; "is")', BOOLEAN)).toBe(false);
    expect(run('icerir("abc"; "")', BOOLEAN)).toBe(true);
    expect(run('İÇERİR(ad; "a")', BOOLEAN, "Kadıköy")).toBe(true);
  });

  test("should give boş for blank text", () => {
    expect(run('İÇERİR(ad; "a")', BOOLEAN)).toBeNull();
  });
});

describe("&", () => {
  test("should join text as written", () => {
    expect(run('ad & " " & "Bey"', TEXT, "Ahmet")).toBe("Ahmet Bey");
  });
});
