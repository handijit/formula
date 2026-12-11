// The list below IS the public contract; this file holds no logic.
import BUILTIN_FUNCTIONS from "./modules/builtin-functions";
import compileFormula from "./modules/compile-formula";
import compileFormulaSet from "./modules/compile-formula-set";
import evaluateFormula from "./modules/evaluate-formula";
import evaluateFormulaSet from "./modules/evaluate-formula-set";
import FORMULA_LIMITS from "./modules/formula-limits";
import type {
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
} from "./types/formula";
import type {
  FunctionDefinition,
  FunctionInfo,
  ParameterDeclaration,
} from "./types/functions";
import type {
  FormulaIssue,
  FormulaIssueCode,
  FormulaSetIssue,
} from "./types/issues";
import type {
  FormulaInput,
  FormulaOutput,
  FormulaScalarInput,
  ListType,
  OutputOf,
  ScalarType,
  ValueType,
  VariableDeclaration,
} from "./types/values";

export {
  BUILTIN_FUNCTIONS,
  compileFormula,
  compileFormulaSet,
  evaluateFormula,
  evaluateFormulaSet,
  FORMULA_LIMITS,
};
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
  FormulaInput,
  FormulaIssue,
  FormulaIssueCode,
  FormulaOutput,
  FormulaProgram,
  FormulaScalarInput,
  FormulaSet,
  FormulaSetIssue,
  FormulaValues,
  FunctionDefinition,
  FunctionInfo,
  ListType,
  OutputOf,
  ParameterDeclaration,
  ScalarType,
  ValueType,
  VariableDeclaration,
};
