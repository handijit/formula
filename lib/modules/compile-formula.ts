import type { CompileOptions, CompileResult } from "../types/formula";
import type { ScalarType } from "../types/values";
import { checkFormula } from "../core/Checker";
import { readEnvironment } from "../helpers/environment.helper";
import { describe } from "../helpers/describe.helper";
import { readScalarType } from "../helpers/declared-types.helper";
import { attempt } from "../helpers/issue.helper";
import { parseFormula } from "../core/Parser";
import { formulaOf } from "../helpers/formula-object.helper";

/**
 * Parses and checks a formula against the host's variables and functions for the result type
 * it must give. Never throws for a mistake in the formula: those come back as issues with
 * Turkish messages and positions, every one the check finds (a syntax mistake stops at the
 * first). Throws a TypeError or a RangeError only for the host's own mistakes: a declaration
 * that is malformed, a name that cannot be written in a formula, two names alike.
 */
const compileFormula = <const Result extends ScalarType>(
  source: string,
  options: CompileOptions<Result>
): CompileResult<Result> => {
  if (typeof source !== "string") {
    throw new TypeError(
      `compileFormula: source must be a string, received ${describe(source)}`
    );
  }
  const environment = readEnvironment(options);
  const result = readScalarType(options.result, "the result") as Result;
  const parsed = attempt(() => parseFormula(source));
  if (!parsed.ok) return { ok: false, issues: Object.freeze([parsed.issue]) };
  const root = parsed.value;
  const outcome = checkFormula(root, environment, result);
  if (outcome.issues.length > 0)
    return { ok: false, issues: Object.freeze([...outcome.issues]) };
  return { ok: true, formula: formulaOf(source, root, result, outcome) };
};

export default compileFormula;
