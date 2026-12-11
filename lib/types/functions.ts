import type {
  FormulaInput,
  FormulaOutput,
  ScalarType,
  ValueType,
} from "./values";

/** A parameter of a host function. */
type ParameterDeclaration = ValueType & {
  /**
   * The function is called with `null` for an absent value. Default false: a call with an
   * absent value is `boş` without calling the function, as with the built-in functions.
   */
  readonly nullable?: boolean;
};

/**
 * A function the host adds to the language, such as a working-day calculation over a holiday
 * calendar. It is called with each argument as a host value: a number rounded once to the
 * parameter's scale and passed as a safe integer, a day as `YYYY-MM-DD`. It returns a value of
 * its result type (a number as a safe integer at the result's scale) or `null` for `boş`. What it
 * throws is not caught.
 */
type FunctionDefinition = {
  /** The parameters, in order; every call passes exactly these. */
  readonly parameters: readonly ParameterDeclaration[];
  /** The type of the value it returns. */
  readonly result: ScalarType;
  /** One Turkish sentence on what it does, for a formula editor's help. */
  readonly summary?: string;
  /** Computes the value. Pure: the same arguments give the same result. */
  readonly evaluate: (args: readonly FormulaInput[]) => FormulaOutput;
};

/** A built-in function, as a formula editor lists it. */
type FunctionInfo = {
  /** The name as it is written in Turkish capitals, such as `YUVARLA`. */
  readonly name: string;
  /** How it is called, such as `YUVARLA(sayı; hane)`. */
  readonly signature: string;
  /** What it does, in one Turkish sentence. */
  readonly summary: string;
};

export type { FunctionDefinition, FunctionInfo, ParameterDeclaration };
