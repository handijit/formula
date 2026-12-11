import type { Node, NodeOf } from "../types/ast";
import type { FormulaInput, FormulaOutput, ScalarType } from "../types/values";
import type {
  HostFunctionEntry,
  Program,
  VariableEntry,
} from "../types/program";
import { readValue } from "../helpers/host-values.helper";
import type { EvaluationContext } from "../functions/builtin";
import { BUILTINS_BY_KEY } from "../functions/builtins";
import {
  add,
  divide,
  isZero,
  multiply,
  negate,
  PrecisionExceeded,
  roundedUnits,
  subtract,
} from "../helpers/rational.helper";
import type { Rational } from "../helpers/rational.helper";
import { fail } from "../helpers/issue.helper";
import { TEXTS } from "../constants/texts.constants";
import { compareValues, equalValues, isDay } from "../helpers/runtime.helper";
import type {
  Day,
  RuntimeScalar,
  RuntimeValue,
} from "../helpers/runtime.helper";

// Walks a checked tree. `boş` (null) flows through a calculation: a sum, a product, a joined
// text or a call with a blank value is blank; a size comparison with a blank is false; `=` and
// `<>` treat blank as a value of its own; `ve`, `veya` and `değil` take blank as false. `ve`,
// `veya`, `EĞER` and `EĞERBOŞSA` evaluate only what decides the result; everything else
// evaluates every part, left to right, so the same formula always reports the same issue.

const MAX_SAFE = BigInt(Number.MAX_SAFE_INTEGER);

/** Reads a variable's value, already checked and converted. */
type Reader = (entry: VariableEntry) => RuntimeValue;

/** A safe integer at `scale`, or `undefined` when the number does not fit one. */
const scaledOf = (value: Rational, scale: number): number | undefined => {
  const units = roundedUnits(value, scale);
  return units > MAX_SAFE || units < -MAX_SAFE ? undefined : Number(units);
};

class Evaluator {
  private readonly program: Program;
  private readonly read: Reader;
  private readonly values = new Map<string, RuntimeValue>();
  private readonly context: EvaluationContext;

  constructor(program: Program, read: Reader, today: string) {
    this.program = program;
    this.read = read;
    this.context = { evaluate: (node) => this.evaluate(node), today };
  }

  evaluate(node: Node): RuntimeValue {
    switch (node.kind) {
      case "number":
      case "text":
      case "boolean":
        return node.value;
      case "null":
        return null;
      case "name":
        return this.variable(node.key);
      case "call":
        return this.exact(node, () => this.call(node));
      case "list":
        return this.list(node);
      case "negate": {
        const operand = this.evaluate(node.operand);
        return operand === null ? null : negate(operand as Rational);
      }
      case "not":
        return this.evaluate(node.operand) !== true;
      case "logical":
        return node.operator === "and"
          ? this.evaluate(node.left) === true &&
              this.evaluate(node.right) === true
          : this.evaluate(node.left) === true ||
              this.evaluate(node.right) === true;
      case "arithmetic":
        return this.exact(node, () => this.arithmetic(node));
      case "concat": {
        const left = this.evaluate(node.left);
        const right = this.evaluate(node.right);
        return left === null || right === null
          ? null
          : (left as string) + (right as string);
      }
      case "compare":
        return this.compare(node);
      case "in": {
        const left = this.evaluate(node.left);
        const right = this.evaluate(node.right);
        if (left === null || right === null) return false;
        return (right as readonly RuntimeScalar[]).some((item) =>
          equalValues(left as RuntimeScalar, item)
        );
      }
    }
  }

  /** Runs `compute`, reporting a number that outgrew the precision limit at `node`. */
  private exact(node: Node, compute: () => RuntimeValue): RuntimeValue {
    try {
      return compute();
    } catch (error) {
      if (error instanceof PrecisionExceeded) {
        fail("out-of-range", TEXTS.precision(), node.start, node.end);
      }
      throw error;
    }
  }

  private variable(key: string): RuntimeValue {
    if (this.values.has(key)) return this.values.get(key) as RuntimeValue;
    const value = this.read(this.program.variables.get(key) as VariableEntry);
    this.values.set(key, value);
    return value;
  }

  private list(node: NodeOf<"list">): RuntimeValue {
    const items: RuntimeScalar[] = [];
    let blank = false;
    for (const item of node.items) {
      const value = this.evaluate(item);
      // A list with a blank in it is blank, like a sum with a blank cell.
      if (value === null) blank = true;
      else items.push(value as RuntimeScalar);
    }
    return blank ? null : items;
  }

  private arithmetic(node: NodeOf<"arithmetic">): RuntimeValue {
    const left = this.evaluate(node.left);
    const right = this.evaluate(node.right);
    if (left === null || right === null) return null;
    const a = left as Rational;
    const b = right as Rational;
    switch (node.operator) {
      case "+":
        return add(a, b);
      case "-":
        return subtract(a, b);
      case "*":
        return multiply(a, b);
      case "/":
        if (isZero(b)) {
          fail(
            "division-by-zero",
            TEXTS.divisionByZero(),
            node.right.start,
            node.right.end
          );
        }
        return divide(a, b);
    }
  }

  private compare(node: NodeOf<"compare">): boolean {
    const left = this.evaluate(node.left);
    const right = this.evaluate(node.right);
    if (left === null || right === null) {
      if (node.operator === "=") return left === right;
      if (node.operator === "<>") return left !== right;
      return false;
    }
    const a = left as RuntimeScalar;
    const b = right as RuntimeScalar;
    switch (node.operator) {
      case "=":
        return equalValues(a, b);
      case "<>":
        return !equalValues(a, b);
      case "<":
        return compareValues(a, b) < 0;
      case "<=":
        return compareValues(a, b) <= 0;
      case ">":
        return compareValues(a, b) > 0;
      case ">=":
        return compareValues(a, b) >= 0;
    }
  }

  private call(node: NodeOf<"call">): RuntimeValue {
    const builtin = BUILTINS_BY_KEY.get(node.key);
    if (builtin !== undefined) return builtin.evaluate(node, this.context);
    return this.host(
      node,
      this.program.functions.get(node.key) as HostFunctionEntry
    );
  }

  private host(node: NodeOf<"call">, entry: HostFunctionEntry): RuntimeValue {
    const values = node.args.map((argument) => this.evaluate(argument));
    const inputs: FormulaInput[] = [];
    for (const [index, value] of values.entries()) {
      const parameter = entry.parameters[
        index
      ] as HostFunctionEntry["parameters"][number];
      if (value === null) {
        if (parameter.nullable !== true) return null;
        inputs.push(null);
        continue;
      }
      const argument = node.args[index] as Node;
      const item = parameter.type === "list" ? parameter.item : parameter;
      const toInput = (scalar: RuntimeScalar): string | number | boolean =>
        this.hostInput(scalar, item, entry.name, index, argument);
      inputs.push(
        Array.isArray(value)
          ? Object.freeze((value as readonly RuntimeScalar[]).map(toInput))
          : toInput(value as RuntimeScalar)
      );
    }
    const output = entry.evaluate(Object.freeze(inputs));
    return readValue(
      output,
      entry.result,
      true,
      `the result of the function "${entry.name}"`
    );
  }

  private hostInput(
    value: RuntimeScalar,
    type: ScalarType,
    name: string,
    index: number,
    argument: Node
  ): string | number | boolean {
    if (typeof value !== "object") return value;
    if (isDay(value)) return value.day;
    const scaled = scaledOf(
      value,
      (type as Extract<ScalarType, { type: "number" }>).scale
    );
    if (scaled === undefined) {
      fail(
        "out-of-range",
        TEXTS.argumentTooLarge(name, index + 1),
        argument.start,
        argument.end
      );
    }
    return scaled as number;
  }
}

/** The host's form of a result of type `type`. */
const toOutput = (
  value: RuntimeValue,
  type: ScalarType,
  root: Node
): FormulaOutput => {
  if (value === null) return null;
  if (type.type === "number") {
    const scaled = scaledOf(value as Rational, type.scale);
    if (scaled === undefined)
      fail("out-of-range", TEXTS.resultTooLarge(), root.start, root.end);
    return scaled as number;
  }
  return type.type === "date"
    ? (value as Day).day
    : (value as string | boolean);
};

/** Evaluates `program`; throws an `IssueSignal` when the values make it fail. */
const runProgram = (
  program: Program,
  read: Reader,
  today: string
): FormulaOutput => {
  const evaluator = new Evaluator(program, read, today);
  return toOutput(
    evaluator.evaluate(program.root),
    program.result,
    program.root
  );
};

export { runProgram };
