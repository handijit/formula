import { describe, expect, test } from "vitest";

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
  açık: { type: "boolean", nullable: true },
  liste: { type: "list", item: { type: "number", scale: 0 } },
} as const;
const run = (
  source: string,
  result: Parameters<typeof valueOf>[1],
  values = {}
): unknown =>
  valueOf(source, result, {
    variables,
    values: { tutar: null, açık: null, liste: [1], ...values },
  });

describe("EĞER", () => {
  test("should give the second value when the condition holds, else the third", () => {
    expect(run("EĞER(doğru; 1; 2)", number(0))).toBe(1);
    expect(run("EĞER(yanlış; 1; 2)", number(0))).toBe(2);
    expect(run('eger(1 > 0; "a"; "b")', TEXT)).toBe("a");
  });

  test("should take a blank condition as false", () => {
    expect(run("EĞER(açık; 1; 2)", number(0))).toBe(2);
  });

  test("should give boş from a branch, of the other branch's type", () => {
    expect(run("EĞER(doğru; boş; 2)", number(0))).toBeNull();
    expect(run("EĞER(yanlış; TARİH(2026; 1; 1); boş)", DATE)).toBeNull();
    expect(run("EĞER(doğru; boş; boş)", BOOLEAN)).toBeNull();
  });

  test("should give a list where both branches are lists", () => {
    expect(run("TOPLA(EĞER(doğru; liste; []))", number(0))).toBe(1);
    expect(run("TOPLA(EĞER(yanlış; []; [2; 3]))", number(0))).toBe(5);
  });

  test("should want a boolean condition and two branches of one type", () => {
    expect(issueOf("EĞER(1; 2; 3)", number(0))).toEqual({
      code: "type-mismatch",
      message:
        "EĞER işlevinin 1. değeri mantıksal değer (doğru ya da yanlış) olmalı; burada sayı var.",
      start: 5,
      end: 6,
    });
    expect(issueOf('EĞER(doğru; 1; "a")', number(0))).toEqual({
      code: "type-mismatch",
      message: "EĞER işlevinin sonuçları aynı türde olmalı: sayı ile metin.",
      start: 0,
      end: 19,
    });
    expect(issueOf('EĞER(doğru; [1]; ["a"])', number(0)).message).toBe(
      "EĞER işlevinin sonuçları aynı türde olmalı: sayı listesi ile metin listesi."
    );
    expect(issueOf("EĞER(doğru; [1]; 1)", number(0)).code).toBe(
      "type-mismatch"
    );
    expect(
      issuesOf("EĞER(doğru; x; 1)", number(0)).map(({ code }) => code)
    ).toEqual(["unknown-name"]);
  });
});

describe("BOŞMU", () => {
  test("should tell whether a value is blank", () => {
    expect(run("BOŞMU(tutar)", BOOLEAN)).toBe(true);
    expect(run("BOŞMU(tutar)", BOOLEAN, { tutar: 0 })).toBe(false);
    expect(run("BOŞMU(liste)", BOOLEAN)).toBe(false);
    expect(run("BOSMU(boş)", BOOLEAN)).toBe(true);
  });
});

describe("EĞERBOŞSA", () => {
  test("should give the value, or the second one when it is blank", () => {
    expect(run("EĞERBOŞSA(tutar; 0)", number(2))).toBe(0);
    expect(run("EĞERBOŞSA(tutar; 0)", number(2), { tutar: 150 })).toBe(150);
  });

  test("should evaluate the second value only when needed", () => {
    expect(run("EĞERBOŞSA(tutar; 1 / 0)", number(2), { tutar: 1 })).toBe(1);
  });

  test("should want two values of one type", () => {
    expect(
      issueOf('EĞERBOŞSA(tutar; "yok")', number(2), { variables }).message
    ).toBe("EĞERBOŞSA işlevinin sonuçları aynı türde olmalı: sayı ile metin.");
    expect(
      compiled("EĞERBOŞSA(boş; açık)", BOOLEAN, { variables }).variables
    ).toEqual(["açık"]);
  });
});
