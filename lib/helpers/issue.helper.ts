import type { FormulaIssue, FormulaIssueCode } from "../types/issues";

/**
 * Carries an issue from deep inside the lexer, the parser or the evaluator to the function that
 * returns it. Never escapes the package: every public function catches it.
 */
class IssueSignal extends Error {
  readonly issue: FormulaIssue;

  constructor(issue: FormulaIssue) {
    super(issue.message);
    this.name = "IssueSignal";
    this.issue = issue;
  }
}

const issueAt = (
  code: FormulaIssueCode,
  message: string,
  start: number,
  end: number
): FormulaIssue => Object.freeze({ code, message, start, end });

/** Stops the work with an issue at `start`–`end`. */
const fail = (
  code: FormulaIssueCode,
  message: string,
  start: number,
  end: number
): never => {
  throw new IssueSignal(issueAt(code, message, start, end));
};

/** The value of `work`, or the issue it stopped with; any other error goes on up. */
const attempt = <T>(
  work: () => T
):
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly issue: FormulaIssue } => {
  try {
    return { ok: true, value: work() };
  } catch (error) {
    if (error instanceof IssueSignal) return { ok: false, issue: error.issue };
    throw error;
  }
};

export { attempt, fail, issueAt };
