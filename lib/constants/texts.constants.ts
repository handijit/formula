// Every Turkish text the package shows to people, in one place. Each message says what is wrong
// and what to write instead. Names of functions appear in capitals and
// are followed by "işlevi" so that no Turkish suffix has to agree with them.

/** A type as a message names it. */
type TypeName =
  | "number"
  | "text"
  | "boolean"
  | "date"
  | "null"
  | "list"
  | "number-list"
  | "text-list"
  | "boolean-list"
  | "date-list";

const TYPE_NAMES: Readonly<Record<TypeName, string>> = {
  number: "sayı",
  text: "metin",
  boolean: "mantıksal değer (doğru ya da yanlış)",
  date: "tarih",
  null: "boş değer",
  list: "liste",
  "number-list": "sayı listesi",
  "text-list": "metin listesi",
  "boolean-list": "mantıksal değer listesi",
  "date-list": "tarih listesi",
};

const typeName = (type: TypeName): string => TYPE_NAMES[type];

const didYouMean = (suggestion: string | undefined): string =>
  suggestion === undefined ? "" : ` Bunu mu demek istediniz: ${suggestion}?`;

const TEXTS = {
  empty: (): string => "Formül boş. Bir ifade yazın; örneğin: tutar > 1000",
  tooLong: (max: number): string =>
    `Formül çok uzun: en çok ${String(max)} karakter yazılabilir.`,
  tooDeep: (max: number): string =>
    `Formül çok iç içe ya da işlem zinciri çok uzun: en çok ${String(max)} düzey yazılabilir. Uzun toplamlar için TOPLA(a; b; …) kullanın.`,
  unexpectedCharacter: (character: string): string =>
    `“${character}” formülde kullanılamaz.`,
  invisibleCharacter: (codePoint: string): string =>
    `Görünmeyen bir karakter (U+${codePoint}) formülde kullanılamaz; silin.`,
  argumentComma: (): string =>
    "Değerler noktalı virgülle ayrılır: MAK(a; b). Ondalık sayılarda virgül kullanılır: 12,5",
  smartQuote: (): string =>
    'Metinler düz çift tırnakla yazılır: "metin". Kıvrık tırnak kullanılamaz.',
  singleQuote: (): string =>
    'Metinler çift tırnakla yazılır: "metin". Tek tırnak kullanılamaz.',
  doubleEquals: (): string => 'Eşitlik için tek = yazılır: tür = "fatura"',
  notEquals: (): string => '“Eşit değil” için <> yazılır: tür <> "fatura"',
  unterminatedText: (): string =>
    'Metin kapanmamış: sonuna çift tırnak (") ekleyin.',
  decimalPoint: (): string =>
    "Ondalık ayırıcı virgüldür: 12,5 yazın. Binlik ayırıcı yazılmaz: 1250",
  numberTooLong: (max: number): string =>
    `Sayı çok uzun: en çok ${String(max)} hane yazılabilir.`,
  numberAndName: (): string =>
    "Sayı ile ad bitişik yazılmış. Çarpma için * kullanın: 2 * adet",
  dangling: (): string =>
    "Virgülden sonra hane gelmeli: 12,5 gibi. Değerleri ayırmak için noktalı virgül yazın.",
  percent: (): string => "% işaretinden sonra bir sayı gelmeli: %20 gibi.",
  nameTooLong: (max: number): string =>
    `Ad çok uzun: en çok ${String(max)} karakter olabilir.`,
  expectedValue: (): string =>
    "Burada bir değer bekleniyordu: sayı, metin, ad, işlev ya da parantez.",
  unexpectedTokenAfter: (token: string): string =>
    `“${token}” burada beklenmiyor. İki değerin arasına bir işlem yazın: +, -, *, /, &, =, ve, veya`,
  unexpectedEnd: (): string => "Formül yarım kaldı: sonuna bir değer yazın.",
  missingParenthesis: (): string => "Açılan parantez kapanmamış: ) ekleyin.",
  missingBracket: (): string => "Liste kapanmamış: ] ekleyin.",
  chainedComparison: (): string =>
    "Karşılaştırmalar art arda yazılamaz: a < b ve b < c biçiminde yazın.",
  unknownName: (name: string, suggestion?: string): string =>
    `“${name}” adında bir değer yok.${didYouMean(suggestion)}`,
  nameIsFunction: (name: string): string =>
    `${name} bir işlevdir; parantezle yazılır: ${name}(…)`,
  unknownFunction: (name: string, suggestion?: string): string =>
    `“${name}” adında bir işlev yok.${didYouMean(suggestion)}`,
  functionIsName: (name: string): string =>
    `“${name}” bir işlev değil; parantezsiz yazılır: ${name}`,
  argumentCount: (name: string, expected: number, given: number): string =>
    `${name} işlevi ${String(expected)} değer ister; ${String(given)} değer yazılmış.`,
  argumentCountAtLeast: (
    name: string,
    minimum: number,
    given: number
  ): string =>
    `${name} işlevi en az ${String(minimum)} değer ister; ${String(given)} değer yazılmış.`,
  argumentType: (
    name: string,
    position: number,
    expected: string,
    actual: TypeName
  ): string =>
    `${name} işlevinin ${String(position)}. değeri ${expected} olmalı; burada ${typeName(actual)} var.`,
  operandType: (operator: string, expected: string, actual: TypeName): string =>
    `${operator} işlemi ${expected} ister; burada ${typeName(actual)} var.`,
  dateArithmetic: (): string =>
    "Tarihle hesap işlevlerle yapılır: GÜNEKLE(tarih; gün), AYEKLE(tarih; ay), GÜNFARKI(başlangıç; bitiş)",
  textJoin: (actual: TypeName): string =>
    `& yalnız metinleri birleştirir; burada ${typeName(actual)} var.`,
  compareTypes: (left: TypeName, right: TypeName): string =>
    `Farklı türler karşılaştırılamaz: ${typeName(left)} ile ${typeName(right)}.`,
  notOrdered: (type: TypeName): string =>
    `${typeName(type)} büyüklükçe karşılaştırılamaz; yalnız = ve <> kullanılır.`,
  listCompared: (): string =>
    'Listeler karşılaştırılamaz. Bir değerin listede olup olmadığını içinde sorar: tür içinde ["fatura"; "irsaliye"]',
  listItemType: (first: TypeName, item: TypeName): string =>
    `Listedeki değerler aynı türde olmalı: ilk değer ${typeName(first)}, bu değer ${typeName(item)}.`,
  listItemNull: (): string =>
    "Listeye boş değer yazılamaz. Boş değeri BOŞMU(değer) ile sorun.",
  nestedList: (): string => "Liste içine liste yazılamaz.",
  inNeedsList: (): string =>
    '“içinde” sağında bir liste ister: tür içinde ["fatura"; "irsaliye"]',
  inItemType: (list: TypeName, actual: TypeName): string =>
    `Bu bir ${typeName(list)}; solda ${typeName(actual)} var.`,
  branchTypes: (name: string, first: TypeName, second: TypeName): string =>
    `${name} işlevinin sonuçları aynı türde olmalı: ${typeName(first)} ile ${typeName(second)}.`,
  sameKind: (name: string, first: TypeName, other: TypeName): string =>
    `${name} işlevinin değerleri aynı türde olmalı: ${typeName(first)} ile ${typeName(other)}.`,
  resultType: (expected: TypeName, actual: TypeName): string =>
    `Bu formül ${typeName(expected)} vermeli; şu an ${typeName(actual)} veriyor.`,
  cycle: (path: readonly string[]): string =>
    `Formüller birbirine dayanıyor: ${path.join(" → ")}. Döngüyü kırmak için birini değiştirin.`,
  divisionByZero: (): string =>
    "Sıfıra bölünemez: bölen sıfır oldu. Böleni EĞER ile denetleyin: EĞER(adet = 0; 0; tutar / adet)",
  resultTooLarge: (): string =>
    "Sonuç çok büyük: saklanabilecek en büyük sayıyı aşıyor.",
  argumentTooLarge: (name: string, position: number): string =>
    `${name} işlevinin ${String(position)}. değeri çok büyük: saklanabilecek en büyük sayıyı aşıyor.`,
  precision: (): string =>
    "Ara sonuç çok büyük ya da çok hassas. Hesabı bölerek yazın ya da ara sonucu YUVARLA ile yuvarlayın.",
  notInteger: (name: string, position: number): string =>
    `${name} işlevinin ${String(position)}. değeri tam sayı olmalı.`,
  placesRange: (name: string, minimum: number, maximum: number): string =>
    `${name} işlevi en az ${String(minimum)}, en çok ${String(maximum)} hane alır.`,
  invalidDate: (year: string, month: string, day: string): string =>
    `Böyle bir gün yok: ${day}.${month}.${year}. Ay 1 ile 12, gün 1 ile ayın son günü arasında olmalı.`,
  dateRange: (): string => "Tarih 1 ile 9999 yıllarının dışına çıkıyor.",
} as const;

export type { TypeName };
export { TEXTS, typeName };
