import type { Node, NodeOf } from "../types/ast";
import type { FormulaIssue, FormulaIssueCode } from "../types/issues";
import type {
  Environment,
  HostFunctionEntry,
  VariableEntry,
} from "../types/program";
import type { ScalarType } from "../types/values";
import type { Builtin } from "../functions/builtin";
import { BUILTINS, BUILTINS_BY_KEY } from "../functions/builtins";
import { issueAt } from "../helpers/issue.helper";
import { TEXTS, typeName } from "../constants/texts.constants";
import { isList, nameOf, staticTypeOf } from "../helpers/static-types.helper";
import type { ScalarKind, StaticType } from "../helpers/static-types.helper";
import { suggest } from "../helpers/suggest.helper";

// The static check: every name and function exists, every operator and function gets the types
// it works on, and the whole gives the type the host asked for. It walks the whole tree and
// reports every problem it finds, each once; a part with a problem has the type `error`, which
// keeps the parts around it quiet.

/** What the check found besides the issues: what the formula reads and calls. */
type CheckOutcome = {
  readonly issues: readonly FormulaIssue[];
  readonly variables: ReadonlyMap<string, VariableEntry>;
  readonly functions: ReadonlyMap<string, HostFunctionEntry>;
  /** Display names of every function called, built-in and host, in order of appearance. */
  readonly called: readonly string[];
  readonly usesToday: boolean;
};

const BOOLEAN_NAME = typeName("boolean");
const NUMBER_NAME = typeName("number");

class Checker {
  private readonly environment: Environment;
  readonly issues: FormulaIssue[] = [];
  readonly variables = new Map<string, VariableEntry>();
  readonly functions = new Map<string, HostFunctionEntry>();
  readonly called = new Set<string>();
  usesToday = false;
  // The nearest known name of each unknown one, asked once however often the formula writes it.
  private readonly nearest = new Map<string, { readonly name?: string }>();

  constructor(environment: Environment) {
    this.environment = environment;
  }

  report = (
    code: FormulaIssueCode,
    message: string,
    start: number,
    end: number
  ): void => {
    this.issues.push(issueAt(code, message, start, end));
  };

  check(node: Node): StaticType {
    switch (node.kind) {
      case "number":
      case "text":
      case "boolean":
        return node.kind;
      case "null":
        return "null";
      case "name":
        return this.checkName(node);
      case "call":
        return this.checkCall(node);
      case "list":
        return this.checkList(node);
      case "negate":
        this.expectOperand(
          this.check(node.operand),
          node.operand,
          "-",
          "number"
        );
        return "number";
      case "not":
        this.expectOperand(
          this.check(node.operand),
          node.operand,
          "değil",
          "boolean"
        );
        return "boolean";
      case "logical": {
        const operator = node.operator === "and" ? "ve" : "veya";
        this.expectOperand(
          this.check(node.left),
          node.left,
          operator,
          "boolean"
        );
        this.expectOperand(
          this.check(node.right),
          node.right,
          operator,
          "boolean"
        );
        return "boolean";
      }
      case "arithmetic":
        return this.checkArithmetic(node);
      case "concat":
        this.expectText(this.check(node.left), node.left);
        this.expectText(this.check(node.right), node.right);
        return "text";
      case "compare":
        return this.checkCompare(node);
      case "in":
        return this.checkIn(node);
    }
  }

  private expectOperand(
    type: StaticType,
    operand: Node,
    operator: string,
    kind: ScalarKind
  ): void {
    if (type === kind || type === "null" || type === "error") return;
    this.report(
      "type-mismatch",
      TEXTS.operandType(
        operator,
        kind === "boolean" ? BOOLEAN_NAME : NUMBER_NAME,
        nameOf(type)
      ),
      operand.start,
      operand.end
    );
  }

  private expectText(type: StaticType, operand: Node): void {
    if (type === "text" || type === "null" || type === "error") return;
    this.report(
      "type-mismatch",
      TEXTS.textJoin(nameOf(type)),
      operand.start,
      operand.end
    );
  }

  private checkName(node: NodeOf<"name">): StaticType {
    const variable = this.environment.variables.get(node.key);
    if (variable !== undefined) {
      if (!this.variables.has(node.key)) this.variables.set(node.key, variable);
      return staticTypeOf(variable.declaration);
    }
    const asFunction = this.functionNamed(node.key);
    this.report(
      "unknown-name",
      asFunction === undefined
        ? TEXTS.unknownName(
            node.name,
            this.nearestTo(`name:${node.key}`, node.key, () =>
              this.environment.variables.values()
            )
          )
        : TEXTS.nameIsFunction(asFunction.name),
      node.start,
      node.end
    );
    return "error";
  }

  private nearestTo(
    question: string,
    key: string,
    candidates: () => Iterable<{ readonly key: string; readonly name: string }>
  ): string | undefined {
    const known = this.nearest.get(question);
    if (known !== undefined) return known.name;
    const name = suggest(key, candidates());
    this.nearest.set(question, { name });
    return name;
  }

  private functionNamed(key: string): Builtin | HostFunctionEntry | undefined {
    return BUILTINS_BY_KEY.get(key) ?? this.environment.functions.get(key);
  }

  private checkCall(node: NodeOf<"call">): StaticType {
    const args = node.args.map((argument) => this.check(argument));
    const target = this.functionNamed(node.key);
    if (target === undefined) {
      const isVariable = this.environment.variables.has(node.key);
      this.report(
        "unknown-function",
        isVariable
          ? TEXTS.functionIsName(node.name)
          : TEXTS.unknownFunction(
              node.name,
              this.nearestTo(`function:${node.key}`, node.key, () => [
                ...BUILTINS,
                ...this.environment.functions.values(),
              ])
            ),
        node.start,
        node.nameEnd
      );
      return "error";
    }
    this.called.add(target.name);
    const isBuiltin = "check" in target;
    const minimum = isBuiltin ? target.minArgs : target.parameters.length;
    const maximum = isBuiltin ? target.maxArgs : target.parameters.length;
    if (args.length < minimum || args.length > maximum) {
      this.report(
        "argument-count",
        minimum === maximum
          ? TEXTS.argumentCount(target.name, minimum, args.length)
          : TEXTS.argumentCountAtLeast(target.name, minimum, args.length),
        node.start,
        node.end
      );
      return "error";
    }
    if (isBuiltin) {
      if (target.usesToday) this.usesToday = true;
      return target.check(args, node, this.report);
    }
    this.functions.set(node.key, target);
    target.parameters.forEach((parameter, index) => {
      this.expectParameter(
        args[index] as StaticType,
        node.args[index] as Node,
        target,
        index,
        parameter
      );
    });
    return target.result.type;
  }

  private expectParameter(
    type: StaticType,
    argument: Node,
    target: HostFunctionEntry,
    index: number,
    parameter: HostFunctionEntry["parameters"][number]
  ): void {
    const expected = staticTypeOf(parameter);
    if (type === "null" || type === "error") return;
    if (isList(expected)) {
      if (isList(type) && (type.list === null || type.list === expected.list))
        return;
    } else if (type === expected) {
      return;
    }
    this.report(
      "type-mismatch",
      TEXTS.argumentType(
        target.name,
        index + 1,
        typeName(nameOf(expected)),
        nameOf(type)
      ),
      argument.start,
      argument.end
    );
  }

  private checkList(node: NodeOf<"list">): StaticType {
    let kind: ScalarKind | null | "error" = null;
    node.items.forEach((item) => {
      const type = this.check(item);
      if (type === "error") return;
      if (type === "null") {
        this.report(
          "type-mismatch",
          TEXTS.listItemNull(),
          item.start,
          item.end
        );
      } else if (isList(type)) {
        this.report("type-mismatch", TEXTS.nestedList(), item.start, item.end);
      } else if (kind === null) {
        kind = type;
        return;
      } else if (kind === "error" || kind === type) {
        return;
      } else {
        this.report(
          "type-mismatch",
          TEXTS.listItemType(kind, type),
          item.start,
          item.end
        );
      }
      kind = "error";
    });
    return kind === "error" ? "error" : { list: kind };
  }

  private checkArithmetic(node: NodeOf<"arithmetic">): StaticType {
    const left = this.check(node.left);
    const right = this.check(node.right);
    if (
      (node.operator === "+" || node.operator === "-") &&
      (left === "date" || right === "date")
    ) {
      this.report(
        "type-mismatch",
        TEXTS.dateArithmetic(),
        node.start,
        node.end
      );
      return "error";
    }
    this.expectOperand(left, node.left, node.operator, "number");
    this.expectOperand(right, node.right, node.operator, "number");
    return "number";
  }

  private checkCompare(node: NodeOf<"compare">): StaticType {
    const left = this.check(node.left);
    const right = this.check(node.right);
    if (left === "error" || right === "error") return "boolean";
    if (isList(left) || isList(right)) {
      this.report("type-mismatch", TEXTS.listCompared(), node.start, node.end);
    } else if (left !== "null" && right !== "null" && left !== right) {
      this.report(
        "type-mismatch",
        TEXTS.compareTypes(left, right),
        node.start,
        node.end
      );
    } else if (
      node.operator !== "=" &&
      node.operator !== "<>" &&
      (left === "boolean" || right === "boolean")
    ) {
      this.report(
        "type-mismatch",
        TEXTS.notOrdered("boolean"),
        node.start,
        node.end
      );
    }
    return "boolean";
  }

  private checkIn(node: NodeOf<"in">): StaticType {
    const left = this.check(node.left);
    const right = this.check(node.right);
    if (right === "error") return "boolean";
    if (!isList(right)) {
      this.report(
        "type-mismatch",
        TEXTS.inNeedsList(),
        node.right.start,
        node.right.end
      );
    } else if (isList(left)) {
      this.report(
        "type-mismatch",
        TEXTS.listCompared(),
        node.left.start,
        node.left.end
      );
    } else if (
      left !== "error" &&
      left !== "null" &&
      right.list !== null &&
      left !== right.list
    ) {
      this.report(
        "type-mismatch",
        TEXTS.inItemType(nameOf(right), left),
        node.left.start,
        node.left.end
      );
    }
    return "boolean";
  }
}

/** Checks `root` against `environment` for a formula that must give `result`. */
const checkFormula = (
  root: Node,
  environment: Environment,
  result: ScalarType
): CheckOutcome => {
  const checker = new Checker(environment);
  const type = checker.check(root);
  if (type !== "error" && type !== "null" && type !== result.type) {
    checker.report(
      "result-type",
      TEXTS.resultType(result.type, nameOf(type)),
      root.start,
      root.end
    );
  }
  // The walk reports a part's own issue after those of its parts (a call after its arguments);
  // an editor lists them in the order of the text, and a stable sort keeps the walk's order
  // where two start at one place.
  return {
    issues: checker.issues.sort((left, right) => left.start - right.start),
    variables: checker.variables,
    functions: checker.functions,
    called: [...checker.called],
    usesToday: checker.usesToday,
  };
};

export type { CheckOutcome };
export { checkFormula };
