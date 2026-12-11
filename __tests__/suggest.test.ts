import { describe, expect, test } from "vitest";

import { suggest } from "../lib/helpers/suggest.helper";

// The textbook table, every cell computed: the reference the banded search must agree with.
const levenshtein = (left: string, right: string): number => {
  let previous = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let i = 1; i <= left.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= right.length; j += 1) {
      current.push(
        Math.min(
          (previous[j] as number) + 1,
          (current[j - 1] as number) + 1,
          (previous[j - 1] as number) + (left[i - 1] === right[j - 1] ? 0 : 1)
        )
      );
    }
    previous = current;
  }
  return previous[right.length] as number;
};

const candidate = (key: string): { key: string; name: string } => ({
  key,
  name: key.toUpperCase(),
});

describe("suggest", () => {
  test("should allow one edit for a short name and two for a longer one", () => {
    expect(suggest("tutr", [candidate("tutar")])).toBe("TUTAR");
    expect(suggest("tur", [candidate("tutar")])).toBeUndefined();
    expect(suggest("kdvorn", [candidate("kdvorani")])).toBe("KDVORANI");
    expect(suggest("kdvo", [candidate("kdvorani")])).toBeUndefined();
  });

  test("should give the nearest, the first declared on a tie", () => {
    expect(
      suggest("abcde", [
        candidate("abxyz"),
        candidate("abcdx"),
        candidate("abcdf"),
      ])
    ).toBe("ABCDX");
    expect(suggest("abcde", [candidate("axcxe"), candidate("abcd")])).toBe(
      "ABCD"
    );
  });

  test("should give nothing without a candidate", () => {
    expect(suggest("a", [])).toBeUndefined();
  });

  test("should agree with the full table on random names", () => {
    let seed = 2026;
    const random = (limit: number): number => {
      seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
      return seed % limit;
    };
    const word = (): string =>
      Array.from({ length: random(9) }, () => "abcıi"[random(5)]).join("");
    for (let round = 0; round < 3000; round += 1) {
      const key = word();
      const candidates = Array.from({ length: 1 + random(6) }, () =>
        candidate(word())
      );
      const allowed = key.length <= 4 ? 1 : 2;
      let expected: string | undefined;
      let best = allowed + 1;
      for (const entry of candidates) {
        const between = levenshtein(key, entry.key);
        if (between < best) {
          expected = entry.name;
          best = between;
        }
      }
      expect(
        suggest(key, candidates),
        `${key} ${JSON.stringify(candidates)}`
      ).toBe(expected);
    }
  });
});
