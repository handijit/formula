import type { Node } from "./ast";
import type { FunctionDefinition, ParameterDeclaration } from "./functions";
import type { ScalarType, VariableDeclaration } from "./values";

/** A declared variable, checked: the name as declared, its fold and a frozen copy of its type. */
type VariableEntry = {
  readonly name: string;
  readonly key: string;
  readonly declaration: VariableDeclaration;
};

/** A host function, checked and copied. */
type HostFunctionEntry = {
  readonly name: string;
  readonly key: string;
  readonly parameters: readonly ParameterDeclaration[];
  readonly result: ScalarType;
  readonly evaluate: FunctionDefinition["evaluate"];
};

/** What a formula may read and call, by folded name. */
type Environment = {
  readonly variables: ReadonlyMap<string, VariableEntry>;
  readonly functions: ReadonlyMap<string, HostFunctionEntry>;
};

/** The checked form of a formula, behind `FormulaProgram`. */
type Program = {
  readonly root: Node;
  readonly result: ScalarType;
  /** Only the variables and host functions the formula uses. */
  readonly variables: ReadonlyMap<string, VariableEntry>;
  readonly functions: ReadonlyMap<string, HostFunctionEntry>;
  readonly usesToday: boolean;
};

export type { Environment, HostFunctionEntry, Program, VariableEntry };
