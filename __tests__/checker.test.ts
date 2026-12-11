import { describe, expect, test } from "vitest";

import type { FunctionDefinition } from "../lib/types/functions";
import {
  BOOLEAN,
  compiled,
  DATE,
  issueOf,
  issuesOf,
  number,
  TEXT,
  valueOf,
} from "./support/formula";

const variables = {
  tutar: { type: "number", scale: 2, nullable: true },
  tür: { type: "text" },
  açık: { type: "boolean" },
  vade: { type: "date" },
  liste: { type: "list", item: { type: "number", scale: 0 } },
  adlar: { type: "list", item: { type: "text" } },
} as const;
const environment = { variables };

const BOOLEAN_NAME = "mantıksal değer (doğru ya da yanlış)";

describe("names", () => {
  test("should find a variable in any case, with or without Turkish letters", () => {
    expect(
      compiled("TUTAR + Tutar + tutar", number(2), environment).variables
    ).toEqual(["tutar"]);
    expect(compiled('TUR = "a"', BOOLEAN, environment).variables).toEqual([
      "tür",
    ]);
  });

  test("should ignore every combining mark of a name, as accents", () => {
    expect(
      compiled("ka\u0302r + kâr", number(2), { variables: { kar: number(2) } })
        .variables
    ).toEqual(["kar"]);
    // A mark outside the common block (U+1DC4) is an accent too.
    expect(compiled("tu\u1dc4tar", number(2), environment).variables).toEqual([
      "tutar",
    ]);
  });

  test("should list the variables in the order they first appear", () => {
    expect(
      compiled('açık ve tür = "a" ve tutar > 1 ve açık', BOOLEAN, environment)
        .variables
    ).toEqual(["açık", "tür", "tutar"]);
  });

  test("should name an unknown name with the nearest known one", () => {
    expect(issueOf("tutr > 1000", BOOLEAN, environment)).toEqual({
      code: "unknown-name",
      message: "“tutr” adında bir değer yok. Bunu mu demek istediniz: tutar?",
      start: 0,
      end: 4,
    });
    expect(issueOf("xyz > 1000", BOOLEAN, environment).message).toBe(
      "“xyz” adında bir değer yok."
    );
  });

  test("should say that a function is written with parentheses", () => {
    expect(issueOf("BUGÜN", DATE)).toEqual({
      code: "unknown-name",
      message: "BUGÜN bir işlevdir; parantezle yazılır: BUGÜN(…)",
      start: 0,
      end: 5,
    });
  });

  test("should report every unknown name, each where it stands", () => {
    expect(
      issuesOf("a + b * a", number(0)).map(({ start, end }) => [start, end])
    ).toEqual([
      [0, 1],
      [4, 5],
      [8, 9],
    ]);
  });
});

describe("functions", () => {
  test("should name an unknown function with the nearest one, at its name", () => {
    expect(issueOf("YUVARLAA(1; 2)", number(0))).toEqual({
      code: "unknown-function",
      message:
        "“YUVARLAA” adında bir işlev yok. Bunu mu demek istediniz: YUVARLA?",
      start: 0,
      end: 8,
    });
    expect(issueOf("ÇARP(1; 2)", number(0)).message).toBe(
      "“ÇARP” adında bir işlev yok."
    );
  });

  test("should say that a variable is written without parentheses", () => {
    expect(issueOf("tutar()", number(2), environment)).toEqual({
      code: "unknown-function",
      message: "“tutar” bir işlev değil; parantezsiz yazılır: tutar",
      start: 0,
      end: 5,
    });
  });

  test("should find a function in any case, with or without Turkish letters", () => {
    expect(valueOf("yuvarla(1,25; 1)", number(1))).toBe(13);
    expect(
      compiled("gunekle(vade; 1) = GÜNEKLE(vade; 1)", BOOLEAN, environment)
        .functions
    ).toEqual(["GÜNEKLE"]);
  });

  test("should count the values of a call", () => {
    expect(issueOf("MUTLAK(1; 2)", number(0))).toEqual({
      code: "argument-count",
      message: "MUTLAK işlevi 1 değer ister; 2 değer yazılmış.",
      start: 0,
      end: 12,
    });
    expect(issueOf("BUGÜN(1)", DATE).message).toBe(
      "BUGÜN işlevi 0 değer ister; 1 değer yazılmış."
    );
    expect(issueOf("MAK(1)", number(0))).toEqual({
      code: "argument-count",
      message: "MAK işlevi en az 2 değer ister; 1 değer yazılmış.",
      start: 0,
      end: 6,
    });
    expect(issueOf("TOPLA()", number(0)).message).toBe(
      "TOPLA işlevi en az 1 değer ister; 0 değer yazılmış."
    );
  });

  test("should check the arguments of a call with the wrong count", () => {
    expect(issuesOf("MUTLAK(x; 2)", number(0)).map(({ code }) => code)).toEqual(
      ["argument-count", "unknown-name"]
    );
  });

  test("should name the expected type of an argument", () => {
    expect(issueOf('MUTLAK("a")', number(0))).toEqual({
      code: "type-mismatch",
      message: "MUTLAK işlevinin 1. değeri sayı olmalı; burada metin var.",
      start: 7,
      end: 10,
    });
  });

  test("should check the arguments of a host function", () => {
    const functions: Record<string, FunctionDefinition> = {
      İŞGÜNÜ: {
        parameters: [DATE, number(0), { type: "list", item: TEXT }],
        result: DATE,
        evaluate: () => null,
      },
    };
    expect(
      issuesOf('İŞGÜNÜ(1; "a"; [1])', DATE, { functions }).map(
        ({ message }) => message
      )
    ).toEqual([
      "İŞGÜNÜ işlevinin 1. değeri tarih olmalı; burada sayı var.",
      "İŞGÜNÜ işlevinin 2. değeri sayı olmalı; burada metin var.",
      "İŞGÜNÜ işlevinin 3. değeri metin listesi olmalı; burada sayı listesi var.",
    ]);
    expect(
      issueOf("İŞGÜNÜ(vade; 1; adlar; 2)", DATE, { functions, variables })
    ).toMatchObject({ code: "argument-count", start: 0, end: 25 });
    expect(
      issueOf("İŞGÜNÜ(vade; 1; tür)", DATE, { functions, variables }).message
    ).toBe(
      "İŞGÜNÜ işlevinin 3. değeri metin listesi olmalı; burada metin var."
    );
    expect(
      compiled("İŞGÜNÜ(vade; boş; [])", DATE, { functions, variables })
        .functions
    ).toEqual(["İŞGÜNÜ"]);
    expect(
      compiled("İŞGÜNÜ(vade; x; adlar)", DATE, {
        functions,
        variables: { ...variables, x: number(3) },
      }).variables
    ).toEqual(["vade", "x", "adlar"]);
  });
});

describe("operators", () => {
  test("should want numbers for arithmetic and a minus sign", () => {
    expect(issueOf('1 + "a"', number(0))).toEqual({
      code: "type-mismatch",
      message: "+ işlemi sayı ister; burada metin var.",
      start: 4,
      end: 7,
    });
    expect(issueOf("-açık", number(0), environment)).toEqual({
      code: "type-mismatch",
      message: `- işlemi sayı ister; burada ${BOOLEAN_NAME} var.`,
      start: 1,
      end: 5,
    });
    expect(issueOf("liste * 2", number(0), environment).message).toBe(
      "* işlemi sayı ister; burada sayı listesi var."
    );
  });

  test("should point day arithmetic to the date functions", () => {
    expect(issueOf("vade + 1", DATE, environment)).toEqual({
      code: "type-mismatch",
      message:
        "Tarihle hesap işlevlerle yapılır: GÜNEKLE(tarih; gün), AYEKLE(tarih; ay), GÜNFARKI(başlangıç; bitiş)",
      start: 0,
      end: 8,
    });
    expect(issueOf("1 - vade", number(0), environment).code).toBe(
      "type-mismatch"
    );
    expect(issueOf("vade * 2", number(0), environment).message).toBe(
      "* işlemi sayı ister; burada tarih var."
    );
  });

  test("should want booleans for ve, veya and değil", () => {
    expect(issueOf("1 ve doğru", BOOLEAN)).toEqual({
      code: "type-mismatch",
      message: `ve işlemi ${BOOLEAN_NAME} ister; burada sayı var.`,
      start: 0,
      end: 1,
    });
    expect(issueOf('doğru veya "a"', BOOLEAN).message).toBe(
      `veya işlemi ${BOOLEAN_NAME} ister; burada metin var.`
    );
    expect(issueOf("değil vade", BOOLEAN, environment).message).toBe(
      `değil işlemi ${BOOLEAN_NAME} ister; burada tarih var.`
    );
  });

  test("should want text on both sides of &", () => {
    expect(issueOf('1 & "a"', TEXT)).toEqual({
      code: "type-mismatch",
      message: "& yalnız metinleri birleştirir; burada sayı var.",
      start: 0,
      end: 1,
    });
    expect(issueOf('"a" & açık', TEXT, environment).start).toBe(6);
  });

  test("should let boş stand anywhere a value does", () => {
    expect(
      compiled('-boş + boş * 2 = boş ve boş & "" = boş', BOOLEAN).variables
    ).toEqual([]);
    expect(compiled("değil boş ve boş veya boş", BOOLEAN).usesToday).toBe(
      false
    );
  });
});

describe("comparisons", () => {
  test("should compare values of one type only", () => {
    expect(issueOf('1 = "1"', BOOLEAN)).toEqual({
      code: "type-mismatch",
      message: "Farklı türler karşılaştırılamaz: sayı ile metin.",
      start: 0,
      end: 7,
    });
    expect(issueOf("vade < 1", BOOLEAN, environment).message).toBe(
      "Farklı türler karşılaştırılamaz: tarih ile sayı."
    );
  });

  test("should order numbers, text and days, never booleans", () => {
    expect(
      compiled('tür < "b" ve vade >= vade ve 1 > 0', BOOLEAN, environment)
        .variables
    ).toEqual(["tür", "vade"]);
    expect(issueOf("açık < doğru", BOOLEAN, environment)).toEqual({
      code: "type-mismatch",
      message: `${BOOLEAN_NAME} büyüklükçe karşılaştırılamaz; yalnız = ve <> kullanılır.`,
      start: 0,
      end: 12,
    });
    expect(issueOf("boş >= doğru", BOOLEAN).code).toBe("type-mismatch");
    expect(
      compiled("açık = doğru ve açık <> boş", BOOLEAN, environment).variables
    ).toEqual(["açık"]);
  });

  test("should not compare lists", () => {
    expect(issueOf("liste = [1]", BOOLEAN, environment)).toEqual({
      code: "type-mismatch",
      message:
        'Listeler karşılaştırılamaz. Bir değerin listede olup olmadığını içinde sorar: tür içinde ["fatura"; "irsaliye"]',
      start: 0,
      end: 11,
    });
    expect(issueOf("1 < []", BOOLEAN).code).toBe("type-mismatch");
  });

  test("should keep quiet about a comparison with a part already wrong", () => {
    expect(issuesOf("x = 1 ve 1 = y", BOOLEAN).map(({ code }) => code)).toEqual(
      ["unknown-name", "unknown-name"]
    );
  });
});

describe("içinde and lists", () => {
  test("should want a list of the value's type on the right", () => {
    expect(issueOf("tür içinde tür", BOOLEAN, environment)).toEqual({
      code: "type-mismatch",
      message:
        '“içinde” sağında bir liste ister: tür içinde ["fatura"; "irsaliye"]',
      start: 11,
      end: 14,
    });
    expect(issueOf("1 içinde adlar", BOOLEAN, environment)).toEqual({
      code: "type-mismatch",
      message: "Bu bir metin listesi; solda sayı var.",
      start: 0,
      end: 1,
    });
    expect(issueOf("liste içinde [liste]", BOOLEAN, environment).code).toBe(
      "type-mismatch"
    );
    expect(issueOf("[1] içinde liste", BOOLEAN, environment)).toMatchObject({
      message: expect.stringContaining("Listeler karşılaştırılamaz") as string,
      start: 0,
      end: 3,
    });
  });

  test("should fit the empty list and boş to any list", () => {
    expect(
      compiled("1 içinde [] ve boş içinde liste", BOOLEAN, environment)
        .variables
    ).toEqual(["liste"]);
    expect(issueOf("x içinde liste", BOOLEAN, environment).code).toBe(
      "unknown-name"
    );
    expect(issueOf("1 içinde x", BOOLEAN).code).toBe("unknown-name");
  });

  test("should want one type in a list, no boş and no list", () => {
    expect(issueOf('1 içinde [1; "a"; 2]', BOOLEAN)).toEqual({
      code: "type-mismatch",
      message:
        "Listedeki değerler aynı türde olmalı: ilk değer sayı, bu değer metin.",
      start: 13,
      end: 16,
    });
    expect(issueOf("1 içinde [1; boş]", BOOLEAN)).toEqual({
      code: "type-mismatch",
      message:
        "Listeye boş değer yazılamaz. Boş değeri BOŞMU(değer) ile sorun.",
      start: 13,
      end: 16,
    });
    expect(issueOf("TOPLA([[1]])", number(0))).toEqual({
      code: "type-mismatch",
      message: "Liste içine liste yazılamaz.",
      start: 7,
      end: 10,
    });
    // After one mistake the rest of the list stays quiet.
    expect(
      issuesOf('1 içinde [1; "a"; doğru; x]', BOOLEAN).map(({ code }) => code)
    ).toEqual(["type-mismatch", "unknown-name"]);
  });
});

describe("the result", () => {
  test("should be of the type the host asks for", () => {
    expect(issueOf("1 + 1", BOOLEAN)).toEqual({
      code: "result-type",
      message: `Bu formül ${BOOLEAN_NAME} vermeli; şu an sayı veriyor.`,
      start: 0,
      end: 5,
    });
    expect(issueOf("liste", number(0), environment).message).toBe(
      "Bu formül sayı vermeli; şu an sayı listesi veriyor."
    );
    expect(issueOf("[]", TEXT).message).toBe(
      "Bu formül metin vermeli; şu an liste veriyor."
    );
    expect(issueOf('"a"', DATE).message).toBe(
      "Bu formül tarih vermeli; şu an metin veriyor."
    );
  });

  test("should let boş be any result", () => {
    expect(valueOf("boş", DATE)).toBeNull();
    expect(valueOf("boş", number(4))).toBeNull();
  });

  test("should not report the result of a part already wrong", () => {
    expect(issuesOf("x", BOOLEAN).map(({ code }) => code)).toEqual([
      "unknown-name",
    ]);
  });
});

describe("every issue at once", () => {
  test("should come in the order of the text", () => {
    expect(
      issuesOf("FOO(x) + YUVARLA(y)", number(0)).map(({ code, start }) => [
        code,
        start,
      ])
    ).toEqual([
      ["unknown-function", 0],
      ["unknown-name", 4],
      ["argument-count", 9],
      ["unknown-name", 17],
    ]);
  });

  test("should keep the walk's order for two issues at one place", () => {
    expect(
      issuesOf('a + 1 = "x"', BOOLEAN).map(({ code, start }) => [code, start])
    ).toEqual([
      ["unknown-name", 0],
      ["type-mismatch", 0],
    ]);
  });
});
