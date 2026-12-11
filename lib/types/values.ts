/** A single value's type. */
type ScalarType =
  /** A decimal, passed and returned as a safe integer at `scale` (0 to 20 digits). */
  | { readonly type: "number"; readonly scale: number }
  /** Text. Compared without regard to case, by the Turkish rule ("I" and "ı", "İ" and "i"). */
  | { readonly type: "text" }
  /** True or false (`doğru`, `yanlış`). */
  | { readonly type: "boolean" }
  /** A calendar day, `YYYY-MM-DD`, without a time zone. */
  | { readonly type: "date" };

/** A list of values of one scalar type, for `içinde` and `TOPLA`. */
type ListType = { readonly type: "list"; readonly item: ScalarType };

/** Any type a variable or a host function's parameter may have. */
type ValueType = ScalarType | ListType;

/** A variable the host offers to formulas, under the name it is declared with. */
type VariableDeclaration = ValueType & {
  /** The value may be absent: the host passes `null` and the formula reads `boş`. Default false. */
  readonly nullable?: boolean;
};

/** A list item as the host passes it. */
type FormulaScalarInput = number | string | boolean;

/**
 * A value as the host passes it: a safe integer at the declared scale, a string (text, or a day
 * as `YYYY-MM-DD`), a boolean, a list of those, or `null` for a nullable variable.
 */
type FormulaInput = FormulaScalarInput | readonly FormulaScalarInput[] | null;

/** A result as the host gets it back: the same shapes as an input, never a list. */
type FormulaOutput = number | string | boolean | null;

/** The JavaScript value of a scalar type: a number for `number`, a string for text and days. */
type OutputOf<Type extends ScalarType> = Type extends { type: "number" }
  ? number
  : Type extends { type: "boolean" }
    ? boolean
    : string;

export type {
  FormulaInput,
  FormulaOutput,
  FormulaScalarInput,
  ListType,
  OutputOf,
  ScalarType,
  ValueType,
  VariableDeclaration,
};
