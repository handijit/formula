import { foldTurkish } from "@handijitcom/tr";

import { MAX_NAME_LENGTH } from "../constants/limits.constants";

// Names are written as people type them: "Tutar", "TUTAR" and "tutar" are one name, and so are
// "GÜNEKLE" and "GUNEKLE". A name is looked up by its Turkish fold (lower case by the Turkish
// rule, then without accents), which is also why two declared names may not fold alike.

/** A name: a letter or `_`, then letters, digits and `_`, in dot-separated parts (`cari.grup`). */
const NAME_PATTERN =
  /^[\p{L}_][\p{L}\p{M}\p{N}_]*(?:\.[\p{L}_][\p{L}\p{M}\p{N}_]*)*$/u;

/** The words of the language, by fold. */
const KEYWORDS = {
  ve: "and",
  veya: "or",
  degil: "not",
  dogru: "true",
  yanlis: "false",
  bos: "null",
  icinde: "in",
} as const;

type Keyword = (typeof KEYWORDS)[keyof typeof KEYWORDS];

/** The key a name is looked up by. */
const foldName = (name: string): string => foldTurkish(name.normalize("NFC"));

/** The keyword a folded name is, if it is one. */
const keywordOf = (key: string): Keyword | undefined =>
  Object.hasOwn(KEYWORDS, key)
    ? KEYWORDS[key as keyof typeof KEYWORDS]
    : undefined;

/** Whether `name` can be written in a formula as a name of its own. */
const isValidName = (name: string): boolean =>
  name.length <= MAX_NAME_LENGTH &&
  NAME_PATTERN.test(name) &&
  keywordOf(foldName(name)) === undefined;

export { foldName, isValidName, keywordOf };
