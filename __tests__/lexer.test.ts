import { describe, expect, test } from "vitest";

import {
  BOOLEAN,
  compiled,
  issueOf,
  number,
  TEXT,
  valueOf,
} from "./support/formula";

describe("numbers", () => {
  test("should read a decimal comma, leading zeros and no thousands separator", () => {
    expect(valueOf("12,5", number(1))).toBe(125);
    expect(valueOf("0,0450", number(4))).toBe(450);
    expect(valueOf("007", number(0))).toBe(7);
    expect(valueOf("1250", number(0))).toBe(1250);
  });

  test("should read a percentage as its fraction", () => {
    expect(valueOf("%20", number(2))).toBe(20);
    expect(valueOf("%12,5", number(3))).toBe(125);
    expect(valueOf("200 * %3", number(0))).toBe(6);
  });

  test("should take 30 digits, the fraction included, and refuse 31", () => {
    expect(valueOf("9".repeat(15), number(0))).toBe(999_999_999_999_999);
    expect(compiled("1," + "9".repeat(29), number(2)).source).toHaveLength(31);
    expect(issueOf("1," + "9".repeat(30), number(2))).toEqual({
      code: "invalid-number",
      message: "Sayı çok uzun: en çok 30 hane yazılabilir.",
      start: 0,
      end: 32,
    });
    expect(issueOf("9".repeat(31), number(0)).end).toBe(31);
  });

  test("should say that the decimal separator is a comma", () => {
    expect(issueOf("1 + 12.5", number(1))).toEqual({
      code: "invalid-number",
      message:
        "Ondalık ayırıcı virgüldür: 12,5 yazın. Binlik ayırıcı yazılmaz: 1250",
      start: 4,
      end: 8,
    });
    expect(issueOf("12,5.75", number(2))).toMatchObject({ start: 0, end: 7 });
    // A point not followed by a digit is no decimal: a character the language does not use.
    expect(issueOf("12.", number(0))).toMatchObject({
      code: "unexpected-character",
      start: 2,
      end: 3,
    });
  });

  test("should ask for digits after a comma", () => {
    expect(issueOf("12, 5", number(0))).toEqual({
      code: "invalid-number",
      message:
        "Virgülden sonra hane gelmeli: 12,5 gibi. Değerleri ayırmak için noktalı virgül yazın.",
      start: 2,
      end: 3,
    });
  });

  test("should refuse a number joined to a name, a digit or a letter, spanning both", () => {
    const joined = {
      code: "invalid-number",
      message: "Sayı ile ad bitişik yazılmış. Çarpma için * kullanın: 2 * adet",
    };
    expect(issueOf("2adet + 1", number(0))).toEqual({
      ...joined,
      start: 0,
      end: 5,
    });
    expect(issueOf("1 + 2_x", number(0))).toMatchObject({ start: 4, end: 7 });
    expect(issueOf("2,5cari.grup", number(0))).toMatchObject({
      start: 0,
      end: 12,
    });
    // A digit that cannot start a name, and a letter outside the BMP: two UTF-16 units.
    expect(issueOf("12٣", number(0))).toEqual({ ...joined, start: 0, end: 3 });
    expect(issueOf("2²", number(0))).toMatchObject({ start: 0, end: 2 });
    expect(issueOf("12𝐀", number(0))).toEqual({ ...joined, start: 0, end: 4 });
  });

  test("should want a number after %", () => {
    expect(
      issueOf("tutar * %", number(0), { variables: { tutar: number(0) } })
    ).toEqual({
      code: "invalid-number",
      message: "% işaretinden sonra bir sayı gelmeli: %20 gibi.",
      start: 8,
      end: 9,
    });
    expect(issueOf("% 20", number(0))).toMatchObject({ start: 0, end: 1 });
  });
});

describe("text", () => {
  test("should read straight double quotes with a doubled quote inside", () => {
    expect(valueOf('"say ""merhaba"""', TEXT)).toBe('say "merhaba"');
    expect(valueOf('""', TEXT)).toBe("");
    expect(valueOf('"a" & """"', TEXT)).toBe('a"');
  });

  test("should keep every character between the quotes", () => {
    expect(valueOf('"  ; ( ] % \t é 😀 "', TEXT)).toBe("  ; ( ] % \t é 😀 ");
  });

  test("should name a text that is not closed", () => {
    expect(issueOf('"abc" & "de', TEXT)).toEqual({
      code: "unterminated-text",
      message: 'Metin kapanmamış: sonuna çift tırnak (") ekleyin.',
      start: 8,
      end: 11,
    });
    expect(issueOf('"a""', TEXT)).toMatchObject({ start: 0, end: 4 });
  });

  test("should refuse single and curly quotes", () => {
    const single = {
      code: "unexpected-character",
      message:
        'Metinler çift tırnakla yazılır: "metin". Tek tırnak kullanılamaz.',
    };
    expect(issueOf("'a'", TEXT)).toEqual({ ...single, start: 0, end: 1 });
    expect(issueOf("‘a’", TEXT)).toEqual({ ...single, start: 0, end: 1 });
    expect(issueOf("’", TEXT)).toEqual({ ...single, start: 0, end: 1 });
    for (const quote of ["“", "”", "„", "«", "»"]) {
      expect(issueOf(`${quote}a`, TEXT)).toEqual({
        code: "unexpected-character",
        message:
          'Metinler düz çift tırnakla yazılır: "metin". Kıvrık tırnak kullanılamaz.',
        start: 0,
        end: 1,
      });
    }
  });
});

describe("names", () => {
  const variables = {
    tutar: number(2),
    "cari.grup": TEXT,
    _iç: number(0),
    tür2: TEXT,
  };

  test("should read letters, digits, _ and dot-separated parts", () => {
    expect(
      compiled('cari.grup & tür2 & "" & _iç & ""', TEXT, {
        variables: { ...variables, _iç: TEXT },
      }).variables
    ).toEqual(["cari.grup", "tür2", "_iç"]);
  });

  test("should not take a trailing dot or a part that starts with a digit", () => {
    expect(issueOf("tutar.", number(2), { variables })).toEqual({
      code: "unexpected-character",
      message: "“.” formülde kullanılamaz.",
      start: 5,
      end: 6,
    });
    expect(issueOf("cari.1", TEXT, { variables }).start).toBe(4);
  });

  test("should take a name of 64 characters and refuse 65", () => {
    const long = "a".repeat(64);
    expect(
      compiled(long, BOOLEAN, { variables: { [long]: BOOLEAN } }).variables
    ).toEqual([long]);
    expect(issueOf("a".repeat(65), BOOLEAN)).toEqual({
      code: "unexpected-token",
      message: "Ad çok uzun: en çok 64 karakter olabilir.",
      start: 0,
      end: 65,
    });
  });
});

describe("mistakes with messages of their own", () => {
  test("should say a single = is equality", () => {
    expect(
      issueOf('tür == "fatura"', BOOLEAN, { variables: { tür: TEXT } })
    ).toEqual({
      code: "unexpected-character",
      message: 'Eşitlik için tek = yazılır: tür = "fatura"',
      start: 4,
      end: 6,
    });
  });

  test("should say <> is inequality", () => {
    expect(issueOf("1 != 2", BOOLEAN)).toEqual({
      code: "unexpected-character",
      message: '“Eşit değil” için <> yazılır: tür <> "fatura"',
      start: 2,
      end: 4,
    });
  });

  test("should say values are separated by semicolons", () => {
    expect(issueOf('MAK("a", "b")', TEXT)).toEqual({
      code: "unexpected-character",
      message:
        "Değerler noktalı virgülle ayrılır: MAK(a; b). Ondalık sayılarda virgül kullanılır: 12,5",
      start: 7,
      end: 8,
    });
    // After a number the comma is a decimal comma that wants its digits.
    expect(issueOf("MAK(1, 2)", number(0)).code).toBe("invalid-number");
  });

  test("should name an invisible character by its code point", () => {
    expect(issueOf("1 +​ 2", number(0))).toEqual({
      code: "unexpected-character",
      message: "Görünmeyen bir karakter (U+200B) formülde kullanılamaz; silin.",
      start: 3,
      end: 4,
    });
    expect(issueOf("1\u0007", number(0)).message).toContain("(U+0007)");
    expect(issueOf("1‮", number(0)).message).toContain("(U+202E)");
  });

  test("should quote any other character whole, even outside the BMP", () => {
    expect(issueOf("1 @ 2", number(0))).toEqual({
      code: "unexpected-character",
      message: "“@” formülde kullanılamaz.",
      start: 2,
      end: 3,
    });
    expect(issueOf("1 + 😀", number(0))).toEqual({
      code: "unexpected-character",
      message: "“😀” formülde kullanılamaz.",
      start: 4,
      end: 6,
    });
    expect(issueOf("#", number(0)).start).toBe(0);
  });

  test("should skip every kind of whitespace", () => {
    expect(valueOf("\t1\n+ 2\r\n", number(0))).toBe(3);
  });
});
