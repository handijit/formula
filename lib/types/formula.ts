import type { FunctionDefinition } from "./functions";
import type { FormulaIssue, FormulaSetIssue } from "./issues";
import type {
  FormulaInput,
  FormulaOutput,
  OutputOf,
  ScalarType,
  VariableDeclaration,
} from "./values";

declare const PROGRAM: unique symbol;

/** The checked form of a formula, which only this package reads. */
type FormulaProgram = { readonly [PROGRAM]: true };

/** What a formula may use besides the built-in language. */
type FormulaEnvironment = {
  /** The variables, by the name a formula writes (matched without regard to case and accents). */
  readonly variables?: Readonly<Record<string, VariableDeclaration>>;
  /** The host's own functions, by name (written in a formula in any case, with or without accents). */
  readonly functions?: Readonly<Record<string, FunctionDefinition>>;
};

/** Options of `compileFormula`. */
type CompileOptions<Result extends ScalarType = ScalarType> =
  FormulaEnvironment & {
    /** The type the formula must give: `boolean` for a condition, a number at a scale for an amount. */
    readonly result: Result;
  };

/** A formula that passed every check, ready to evaluate any number of times. */
type Formula<Result extends ScalarType = ScalarType> = {
  /** The text it was compiled from, as given. */
  readonly source: string;
  /** The type it gives. */
  readonly result: Result;
  /** The declared names of the variables it reads, in the order they first appear. */
  readonly variables: readonly string[];
  /** The functions it calls, built-in ones by their Turkish capitals, in order of appearance. */
  readonly functions: readonly string[];
  /** Whether it calls `BUGÜN()`, so that evaluating it needs `today`. */
  readonly usesToday: boolean;
  /** The checked form. */
  readonly program: FormulaProgram;
};

/** The outcome of `compileFormula`: the formula, or every problem found. */
type CompileResult<Result extends ScalarType = ScalarType> =
  | { readonly ok: true; readonly formula: Formula<Result> }
  | { readonly ok: false; readonly issues: readonly FormulaIssue[] };

/** Options of `evaluateFormula` and `evaluateFormulaSet`. */
type EvaluateOptions = {
  /**
   * The company's today as `YYYY-MM-DD`, for `BUGÜN()`; required by a formula that calls it.
   * The host reads it in the company's time zone (`@handijitcom/date`); a formula never reads a
   * clock.
   */
  readonly today?: string;
};

/** The values a formula reads, by declared name; other keys are ignored. */
type FormulaValues = Readonly<Record<string, FormulaInput>>;

/** The outcome of `evaluateFormula`: the value (`null` for `boş`), or the problem. */
type EvaluationResult<Result extends ScalarType = ScalarType> =
  | { readonly ok: true; readonly value: OutputOf<Result> | null }
  | { readonly ok: false; readonly issue: FormulaIssue };

/** One formula of a set: its text and the type it gives. */
type FormulaDefinition = {
  /** The formula's text; it may name the other formulas of the set. */
  readonly source: string;
  /** The type it gives; a number is rounded to its scale before another formula reads it. */
  readonly result: ScalarType;
};

/** Named formulas that read each other, checked and put in the order they are computed. */
type FormulaSet = {
  /** The names in the order they are evaluated: each after every formula it reads. */
  readonly order: readonly string[];
  /** The compiled formulas, by the names the set defines. */
  readonly formulas: Readonly<Record<string, Formula>>;
};

/** The outcome of `compileFormulaSet`. */
type CompileSetResult =
  | { readonly ok: true; readonly set: FormulaSet }
  | { readonly ok: false; readonly issues: readonly FormulaSetIssue[] };

/** The outcome of `evaluateFormulaSet`: every formula's value, or the first problem. */
type EvaluationSetResult =
  | {
      readonly ok: true;
      readonly values: Readonly<Record<string, FormulaOutput>>;
    }
  | { readonly ok: false; readonly issue: FormulaSetIssue };

export type {
  CompileOptions,
  CompileResult,
  CompileSetResult,
  EvaluateOptions,
  EvaluationResult,
  EvaluationSetResult,
  Formula,
  FormulaDefinition,
  FormulaEnvironment,
  FormulaProgram,
  FormulaSet,
  FormulaValues,
};
