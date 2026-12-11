import { isList, nameOf } from "../helpers/static-types.helper";
import type { ScalarKind, StaticType } from "../helpers/static-types.helper";
import { compareValues } from "../helpers/runtime.helper";
import type { RuntimeScalar } from "../helpers/runtime.helper";
import { add, negate, round, ZERO } from "../helpers/rational.helper";
import type { Rational } from "../helpers/rational.helper";
import { fail } from "../helpers/issue.helper";
import { TEXTS } from "../constants/texts.constants";
import { builtin, integerArgument, strict } from "./builtin";
import type { Builtin, Call, EvaluationContext } from "./builtin";

/** The places `YUVARLA` takes: to the hundred-trillion at one end, decimal's deepest scale at the other. */
const MIN_PLACES = -15;
const MAX_PLACES = 20;

const ROUND: Builtin = strict({
  name: "YUVARLA",
  signature: "YUVARLA(sayı; hane)",
  summary:
    "Sayıyı verilen ondalık haneye yuvarlar, yarımı sıfırdan uzağa (2,5 → 3; -2,5 → -3). Eksi hane onlara, yüzlere yuvarlar.",
  parameters: ["number", "number"],
  result: "number",
  compute: (args, call) => {
    const places = integerArgument("YUVARLA", call, args, 1);
    if (places < BigInt(MIN_PLACES) || places > BigInt(MAX_PLACES)) {
      const node = call.args[1] as Call["args"][number];
      fail(
        "out-of-range",
        TEXTS.placesRange("YUVARLA", MIN_PLACES, MAX_PLACES),
        node.start,
        node.end
      );
    }
    return round(args[0] as Rational, Number(places));
  },
});

const ABSOLUTE: Builtin = strict({
  name: "MUTLAK",
  signature: "MUTLAK(sayı)",
  summary: "Sayının işaretsiz değerini verir: MUTLAK(-5) = 5.",
  parameters: ["number"],
  result: "number",
  compute: ([value]) => {
    const number = value as Rational;
    return number.numerator < 0n ? negate(number) : number;
  },
});

const ORDERED: ReadonlySet<StaticType> = new Set<ScalarKind>([
  "number",
  "text",
  "date",
]);

/** Every argument's values, or `undefined` when one is `boş`. */
const valuesOf = (
  call: Call,
  { evaluate }: EvaluationContext
): RuntimeScalar[] | undefined => {
  const values: RuntimeScalar[] = [];
  for (const node of call.args) {
    const value = evaluate(node);
    if (value === null) return undefined;
    if (Array.isArray(value)) values.push(...(value as RuntimeScalar[]));
    else values.push(value as RuntimeScalar);
  }
  return values;
};

/** `MİN` or `MAK`: the values must share one ordered type. */
const extreme = (name: string, summary: string, direction: 1 | -1): Builtin =>
  builtin({
    name,
    signature: `${name}(değer1; değer2; …)`,
    summary,
    minArgs: 2,
    maxArgs: Infinity,
    check: (args, call, report) => {
      let kind: StaticType = "null";
      args.forEach((type, index) => {
        if (type === "null" || type === "error") return;
        const node = call.args[index] as Call["args"][number];
        if (!ORDERED.has(type)) {
          report(
            "type-mismatch",
            TEXTS.argumentType(
              name,
              index + 1,
              "sayı, metin ya da tarih",
              nameOf(type)
            ),
            node.start,
            node.end
          );
          kind = "error";
        } else if (kind === "null") {
          kind = type;
        } else if (kind !== "error" && kind !== type) {
          report(
            "type-mismatch",
            TEXTS.sameKind(name, nameOf(kind), nameOf(type)),
            node.start,
            node.end
          );
          kind = "error";
        }
      });
      return kind;
    },
    evaluate: (call, context) => {
      const values = valuesOf(call, context);
      if (values === undefined) return null;
      return values.reduce((best, value) =>
        compareValues(value, best) === direction ? value : best
      );
    },
  });

const MINIMUM = extreme(
  "MİN",
  "Değerlerin en küçüğünü verir (sayı, metin ya da tarih); biri boşsa boş verir.",
  -1
);

const MAXIMUM = extreme(
  "MAK",
  "Değerlerin en büyüğünü verir (sayı, metin ya da tarih); biri boşsa boş verir.",
  1
);

const isNumberish = (type: StaticType): boolean =>
  type === "number" ||
  type === "null" ||
  type === "error" ||
  (isList(type) && (type.list === null || type.list === "number"));

const SUM: Builtin = builtin({
  name: "TOPLA",
  signature: "TOPLA(sayı1; sayı2; …)",
  summary:
    "Sayıları ve sayı listelerinin değerlerini toplar; biri boşsa boş verir. Uzun toplamlar için + yerine kullanılır.",
  minArgs: 1,
  maxArgs: Infinity,
  check: (args, call, report) => {
    args.forEach((type, index) => {
      if (isNumberish(type)) return;
      const node = call.args[index] as Call["args"][number];
      report(
        "type-mismatch",
        TEXTS.argumentType(
          "TOPLA",
          index + 1,
          "sayı ya da sayı listesi",
          nameOf(type)
        ),
        node.start,
        node.end
      );
    });
    return "number";
  },
  evaluate: (call, context) => {
    const values = valuesOf(call, context);
    if (values === undefined) return null;
    return (values as Rational[]).reduce(add, ZERO);
  },
});

export const NUMBER_FUNCTIONS: readonly Builtin[] = [
  ROUND,
  ABSOLUTE,
  MINIMUM,
  MAXIMUM,
  SUM,
];
