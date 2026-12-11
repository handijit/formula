import { textKey } from "../helpers/runtime.helper";
import { fromScaled } from "../helpers/rational.helper";
import { strict } from "./builtin";
import type { Builtin } from "./builtin";

const LENGTH: Builtin = strict({
  name: "UZUNLUK",
  signature: "UZUNLUK(metin)",
  summary:
    "Metnin kaç karakter olduğunu verir: birleşik harf bir sayılır, birkaç parçadan oluşan emoji (aile, bayrak) parçaları kadar.",
  parameters: ["text"],
  result: "number",
  // Unicode code points after NFC: "ö" written as o and a combining mark counts once, and so
  // does a character outside the BMP; an emoji joined from several code points (a family, a
  // flag) counts each of them. Code points, not grapheme clusters, so that the count does not
  // change with the ICU version of the Node.js or Electron that runs it.
  compute: ([text]) =>
    fromScaled([...(text as string).normalize("NFC")].length, 0),
});

const CONTAINS: Builtin = strict({
  name: "İÇERİR",
  signature: "İÇERİR(metin; aranan)",
  summary:
    "Metin aranan metni içeriyorsa doğru verir; büyük ve küçük harf ayrılmaz (I ile ı, İ ile i Türkçe kurala göre).",
  parameters: ["text", "text"],
  result: "boolean",
  compute: ([text, sought]) =>
    textKey(text as string).includes(textKey(sought as string)),
});

export const TEXT_FUNCTIONS: readonly Builtin[] = [LENGTH, CONTAINS];
