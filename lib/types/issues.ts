/** What went wrong, as a stable code for a program to branch on; the message is for people. */
type FormulaIssueCode =
  | "empty"
  | "too-long"
  | "too-deep"
  | "unexpected-character"
  | "unterminated-text"
  | "invalid-number"
  | "unexpected-token"
  | "unexpected-end"
  | "chained-comparison"
  | "unknown-name"
  | "unknown-function"
  | "argument-count"
  | "type-mismatch"
  | "result-type"
  | "cycle"
  | "division-by-zero"
  | "out-of-range"
  | "not-integer"
  | "invalid-date";

/** A problem in a formula, with a Turkish message and where it is in the text. */
type FormulaIssue = {
  /** The kind of problem. */
  readonly code: FormulaIssueCode;
  /** What is wrong and what to do about it, in Turkish, ready to show under the input. */
  readonly message: string;
  /** Where the problem starts, as a string index (UTF-16 code units) of the formula's text. */
  readonly start: number;
  /** Where it ends, exclusive; equal to `start` at the end of the text. */
  readonly end: number;
};

/** A problem in one formula of a set, with the name of that formula. */
type FormulaSetIssue = FormulaIssue & {
  /** The name of the formula the problem is in, as the set defines it. */
  readonly formula: string;
};

export type { FormulaIssue, FormulaIssueCode, FormulaSetIssue };
