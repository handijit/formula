import type {
  EvaluateOptions,
  EvaluationResult,
  Formula,
  FormulaValues,
} from "../types/formula";
import type { OutputOf, ScalarType } from "../types/values";
import { runProgram } from "../core/Evaluator";
import { attempt } from "../helpers/issue.helper";
import { programOf } from "../helpers/formula-object.helper";
import {
  readToday,
  readVariable,
  valuesRecord,
} from "../helpers/read-inputs.helper";

const CALLER = "evaluateFormula";

/**
 * Evaluates a compiled formula with the host's values. A number comes back as a safe integer at
 * the result's scale, rounded once, half away from zero; `boş` comes back as null. Never
 * throws for what the values make of the formula (a division by zero, a day that does not
 * exist): that is an issue. Throws a TypeError for the host's mistakes: a value missing or of
 * the wrong type, or no `today` for a formula that calls `BUGÜN()`.
 */
const evaluateFormula = <Result extends ScalarType>(
  formula: Formula<Result>,
  values: FormulaValues,
  options: EvaluateOptions = {}
): EvaluationResult<Result> => {
  const program = programOf(formula, "the first argument");
  const record = valuesRecord(values, CALLER);
  const today = readToday(options, program.usesToday, CALLER);
  const outcome = attempt(() =>
    runProgram(program, (entry) => readVariable(record, entry, CALLER), today)
  );
  return outcome.ok
    ? { ok: true, value: outcome.value as OutputOf<Result> | null }
    : outcome;
};

export default evaluateFormula;
