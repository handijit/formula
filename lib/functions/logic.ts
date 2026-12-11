import type { Node } from "../types/ast";
import { nameOf, unify } from "../helpers/static-types.helper";
import type { StaticType } from "../helpers/static-types.helper";
import { TEXTS } from "../constants/texts.constants";
import { builtin, expectArgument } from "./builtin";
import type { Builtin, Call, Report } from "./builtin";

/** The type two results share, or the issue that they differ. */
const shared = (
  name: string,
  call: Call,
  first: StaticType,
  second: StaticType,
  report: Report
): StaticType => {
  const type = unify(first, second);
  if (type !== undefined) return type;
  report(
    "type-mismatch",
    TEXTS.branchTypes(name, nameOf(first), nameOf(second)),
    call.start,
    call.end
  );
  return "error";
};

const IF: Builtin = builtin({
  name: "EĞER",
  signature: "EĞER(koşul; doğruysa; yanlışsa)",
  summary:
    "Koşul doğruysa ikinci değeri, değilse üçüncüsünü verir; boş koşul yanlış sayılır. Yalnız seçilen değer hesaplanır.",
  minArgs: 3,
  maxArgs: 3,
  check: (args, call, report) => {
    expectArgument("EĞER", call, args, 0, "boolean", report);
    return shared(
      "EĞER",
      call,
      args[1] as StaticType,
      args[2] as StaticType,
      report
    );
  },
  evaluate: ({ args: [condition, whenTrue, whenFalse] }, { evaluate }) =>
    evaluate(condition as Node) === true
      ? evaluate(whenTrue as Node)
      : evaluate(whenFalse as Node),
});

const IS_NULL: Builtin = builtin({
  name: "BOŞMU",
  signature: "BOŞMU(değer)",
  summary: "Değer boşsa doğru, değilse yanlış verir.",
  minArgs: 1,
  maxArgs: 1,
  check: () => "boolean",
  evaluate: ({ args: [value] }, { evaluate }) =>
    evaluate(value as Node) === null,
});

const IF_NULL: Builtin = builtin({
  name: "EĞERBOŞSA",
  signature: "EĞERBOŞSA(değer; yerine)",
  summary:
    "Değer boş değilse onu, boşsa ikinci değeri verir. İkinci değer yalnız gerektiğinde hesaplanır.",
  minArgs: 2,
  maxArgs: 2,
  check: (args, call, report) =>
    shared(
      "EĞERBOŞSA",
      call,
      args[0] as StaticType,
      args[1] as StaticType,
      report
    ),
  evaluate: ({ args: [value, fallback] }, { evaluate }) =>
    evaluate(value as Node) ?? evaluate(fallback as Node),
});

export const LOGIC_FUNCTIONS: readonly Builtin[] = [IF, IS_NULL, IF_NULL];
