// Shorthands for the tests: compile a formula that must compile, read the issues of one that
// must not, evaluate in one step.
import { expect } from "vitest";

import compileFormula from "../../lib/modules/compile-formula";
import evaluateFormula from "../../lib/modules/evaluate-formula";
import type {
  CompileOptions,
  EvaluateOptions,
  Formula,
  FormulaValues,
} from "../../lib/types/formula";
import type { FormulaIssue } from "../../lib/types/issues";
import type { FormulaOutput, ScalarType } from "../../lib/types/values";

const number = (scale: number): { type: "number"; scale: number } => ({
  type: "number",
  scale,
});
const BOOLEAN = { type: "boolean" } as const;
const TEXT = { type: "text" } as const;
const DATE = { type: "date" } as const;

type Environment = Omit<CompileOptions, "result">;

/** The formula; fails the test with the issues when it does not compile. */
const compiled = <Result extends ScalarType>(
  source: string,
  result: Result,
  environment: Environment = {}
): Formula<Result> => {
  const outcome = compileFormula(source, { ...environment, result });
  if (!outcome.ok) {
    expect.fail(`${source}: ${JSON.stringify(outcome.issues)}`);
  }
  return outcome.formula;
};

/** The issues of a formula that must not compile. */
const issuesOf = (
  source: string,
  result: ScalarType,
  environment: Environment = {}
): readonly FormulaIssue[] => {
  const outcome = compileFormula(source, { ...environment, result });
  if (outcome.ok) expect.fail(`${source} compiled`);
  return outcome.issues;
};

/** The one issue of a formula that must not compile. */
const issueOf = (
  source: string,
  result: ScalarType,
  environment: Environment = {}
): FormulaIssue => {
  const issues = issuesOf(source, result, environment);
  expect(issues).toHaveLength(1);
  return issues[0] as FormulaIssue;
};

/** The value of a formula that must compile and evaluate. */
const valueOf = (
  source: string,
  result: ScalarType,
  {
    values = {},
    today,
    ...environment
  }: Environment & {
    values?: FormulaValues;
    today?: string;
  } = {}
): FormulaOutput => {
  const options: EvaluateOptions = today === undefined ? {} : { today };
  const outcome = evaluateFormula(
    compiled(source, result, environment),
    values,
    options
  );
  if (!outcome.ok) {
    expect.fail(`${source}: ${JSON.stringify(outcome.issue)}`);
  }
  return outcome.value;
};

/** The issue a formula that compiles stops with when evaluated. */
const evaluationIssueOf = (
  source: string,
  result: ScalarType,
  {
    values = {},
    today,
    ...environment
  }: Environment & {
    values?: FormulaValues;
    today?: string;
  } = {}
): FormulaIssue => {
  const options: EvaluateOptions = today === undefined ? {} : { today };
  const outcome = evaluateFormula(
    compiled(source, result, environment),
    values,
    options
  );
  if (outcome.ok) expect.fail(`${source} gave ${String(outcome.value)}`);
  return outcome.issue;
};

export {
  BOOLEAN,
  compiled,
  DATE,
  evaluationIssueOf,
  issueOf,
  issuesOf,
  number,
  TEXT,
  valueOf,
};
