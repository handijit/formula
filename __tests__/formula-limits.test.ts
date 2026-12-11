import { describe, expect, test } from "vitest";

import FORMULA_LIMITS from "../lib/modules/formula-limits";

describe("FORMULA_LIMITS", () => {
  test("should state the bounds the language keeps", () => {
    expect(FORMULA_LIMITS).toEqual({
      sourceLength: 10_000,
      depth: 100,
      digits: 30,
      nameLength: 64,
      scale: 20,
    });
    expect(Object.isFrozen(FORMULA_LIMITS)).toBe(true);
  });
});
