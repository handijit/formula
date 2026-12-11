import type {
  EvaluateOptions,
  EvaluationSetResult,
  FormulaSet,
  FormulaValues,
} from "../types/formula";
import type { FormulaOutput } from "../types/values";
import { describe, isRecord } from "../helpers/describe.helper";
import { readValue } from "../helpers/host-values.helper";
import { runProgram } from "../core/Evaluator";
import { attempt } from "../helpers/issue.helper";
import { foldName } from "../helpers/names.helper";
import { programOf } from "../helpers/formula-object.helper";
import {
  readToday,
  readVariable,
  valuesRecord,
} from "../helpers/read-inputs.helper";

const CALLER = "evaluateFormulaSet";

/**
 * Evaluates every formula of a set in its order, each with the host's values and the results
 * of the formulas before it (rounded to their scales). Returns every result by name, or the
 * first issue with the name of the formula it came from. Throws as `evaluateFormula` does.
 */
const evaluateFormulaSet = (
  set: FormulaSet,
  values: FormulaValues,
  options: EvaluateOptions = {}
): EvaluationSetResult => {
  if (!isRecord(set) || !Array.isArray(set.order) || !isRecord(set.formulas)) {
    throw new TypeError(
      `${CALLER}: expected a set made by compileFormulaSet, received ${describe(set)}`
    );
  }
  const programs = set.order.map((name) => ({
    name,
    key: foldName(name),
    program: programOf(set.formulas[name], `the formula "${name}"`),
  }));
  const record = valuesRecord(values, CALLER);
  const today = readToday(
    options,
    programs.some(({ program }) => program.usesToday),
    CALLER
  );
  const computed = new Map<string, FormulaOutput>();
  const results: [string, FormulaOutput][] = [];
  for (const { name, key, program } of programs) {
    const outcome = attempt(() =>
      runProgram(
        program,
        (entry) =>
          computed.has(entry.key)
            ? readValue(
                computed.get(entry.key),
                entry.declaration,
                true,
                `the formula "${entry.name}"`
              )
            : readVariable(record, entry, CALLER),
        today
      )
    );
    if (!outcome.ok) {
      return {
        ok: false,
        issue: Object.freeze({ ...outcome.issue, formula: name }),
      };
    }
    computed.set(key, outcome.value);
    results.push([name, outcome.value]);
  }
  return { ok: true, values: Object.freeze(Object.fromEntries(results)) };
};

export default evaluateFormulaSet;
