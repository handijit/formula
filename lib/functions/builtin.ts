import type { NodeOf } from "../types/ast";
import type { FormulaIssueCode } from "../types/issues";
import { nameOf } from "../helpers/static-types.helper";
import type { ScalarKind, StaticType } from "../helpers/static-types.helper";
import type { RuntimeScalar, RuntimeValue } from "../helpers/runtime.helper";
import { isInteger } from "../helpers/rational.helper";
import type { Rational } from "../helpers/rational.helper";
import { fail } from "../helpers/issue.helper";
import { foldName } from "../helpers/names.helper";
import { TEXTS, typeName } from "../constants/texts.constants";

/** Records an issue and lets the check go on. */
type Report = (
  code: FormulaIssueCode,
  message: string,
  start: number,
  end: number
) => void;

type Call = NodeOf<"call">;

/** What a built-in function gets from the evaluator. */
type EvaluationContext = {
  /** Evaluates one argument; a function decides which and when. */
  readonly evaluate: (node: Call["args"][number]) => RuntimeValue;
  /** The company's today, `YYYY-MM-DD`; there whenever the formula calls `BUGÜN()`. */
  readonly today: string;
};

/** A function of the language. */
type Builtin = {
  /** As written in Turkish capitals. */
  readonly name: string;
  /** The folded name it is found by. */
  readonly key: string;
  readonly signature: string;
  readonly summary: string;
  readonly minArgs: number;
  /** `Infinity` for a function that takes any number of values. */
  readonly maxArgs: number;
  /** Whether it reads today, so that evaluating needs `today`. */
  readonly usesToday: boolean;
  /** The result type for these argument types; reports what does not fit. */
  readonly check: (
    args: readonly StaticType[],
    call: Call,
    report: Report
  ) => StaticType;
  readonly evaluate: (call: Call, context: EvaluationContext) => RuntimeValue;
};

type BuiltinSpec = Omit<Builtin, "key" | "usesToday"> & {
  readonly usesToday?: boolean;
};

const builtin = (spec: BuiltinSpec): Builtin =>
  Object.freeze({
    ...spec,
    key: foldName(spec.name),
    usesToday: spec.usesToday ?? false,
  });

/** Whether an argument of type `actual` can be passed where a `kind` is expected. */
const fits = (actual: StaticType, kind: ScalarKind): boolean =>
  actual === kind || actual === "null" || actual === "error";

/** Reports the argument at `index` unless it fits `kind`. */
const expectArgument = (
  name: string,
  call: Call,
  args: readonly StaticType[],
  index: number,
  kind: ScalarKind,
  report: Report
): void => {
  const actual = args[index] as StaticType;
  if (fits(actual, kind)) return;
  const node = call.args[index] as Call["args"][number];
  report(
    "type-mismatch",
    TEXTS.argumentType(name, index + 1, typeName(kind), nameOf(actual)),
    node.start,
    node.end
  );
};

type StrictSpec = {
  readonly name: string;
  readonly signature: string;
  readonly summary: string;
  readonly parameters: readonly ScalarKind[];
  readonly result: ScalarKind;
  readonly usesToday?: boolean;
  /** The value from arguments none of which is `boş`. */
  readonly compute: (
    args: readonly RuntimeScalar[],
    call: Call,
    context: EvaluationContext
  ) => RuntimeValue;
};

/**
 * A function with a fixed list of scalar parameters that gives `boş` when any argument is
 * `boş`, like a calculation with a blank cell in it.
 */
const strict = ({
  parameters,
  result,
  compute,
  ...spec
}: StrictSpec): Builtin =>
  builtin({
    ...spec,
    minArgs: parameters.length,
    maxArgs: parameters.length,
    check: (args, call, report) => {
      parameters.forEach((kind, index) => {
        expectArgument(spec.name, call, args, index, kind, report);
      });
      return result;
    },
    evaluate: (call, context) => {
      const values: RuntimeScalar[] = [];
      for (const node of call.args) {
        const value = context.evaluate(node);
        if (value === null) return null;
        values.push(value as RuntimeScalar);
      }
      return compute(values, call, context);
    },
  });

/** The whole number an argument holds, or the issue that it is not one. */
const integerArgument = (
  name: string,
  call: Call,
  args: readonly RuntimeScalar[],
  index: number
): bigint => {
  const value = args[index] as Rational;
  if (!isInteger(value)) {
    const node = call.args[index] as Call["args"][number];
    fail(
      "not-integer",
      TEXTS.notInteger(name, index + 1),
      node.start,
      node.end
    );
  }
  return value.numerator;
};

export type { Builtin, Call, EvaluationContext, Report };
export { builtin, expectArgument, integerArgument, strict };
