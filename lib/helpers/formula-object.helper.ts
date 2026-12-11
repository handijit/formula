import type { Node } from "../types/ast";
import type { Formula, FormulaProgram } from "../types/formula";
import type { Program } from "../types/program";
import type { ScalarType } from "../types/values";
import type { CheckOutcome } from "../core/Checker";
import { isRecord } from "./describe.helper";

/** The public formula object for a checked tree. */
const formulaOf = <Result extends ScalarType>(
  source: string,
  root: Node,
  result: Result,
  outcome: CheckOutcome
): Formula<Result> => {
  const program: Program = Object.freeze({
    root,
    result,
    variables: outcome.variables,
    functions: outcome.functions,
    usesToday: outcome.usesToday,
  });
  return Object.freeze({
    source,
    result,
    variables: Object.freeze(
      [...outcome.variables.values()].map((entry) => entry.name)
    ),
    functions: Object.freeze([...outcome.called]),
    usesToday: outcome.usesToday,
    program: program as unknown as FormulaProgram,
  });
};

/** The program inside a formula, or a TypeError when `formula` did not come from this package. */
const programOf = (formula: unknown, where: string): Program => {
  const program = isRecord(formula) ? formula.program : undefined;
  if (
    !isRecord(program) ||
    !isRecord(program.root) ||
    !(program.variables instanceof Map)
  ) {
    throw new TypeError(
      `formula: ${where} must be a formula made by compileFormula or compileFormulaSet`
    );
  }
  return program as unknown as Program;
};

export { formulaOf, programOf };
