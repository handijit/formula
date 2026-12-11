import type {
  FunctionDefinition,
  ParameterDeclaration,
} from "../types/functions";
import type {
  Environment,
  HostFunctionEntry,
  VariableEntry,
} from "../types/program";
import type { VariableDeclaration } from "../types/values";
import { BUILTINS_BY_KEY } from "../functions/builtins";
import { foldName, isValidName } from "./names.helper";
import { describe, isRecord } from "./describe.helper";
import {
  readNullable,
  readScalarType,
  readValueType,
} from "./declared-types.helper";

// The host's variables and functions, checked: names a formula can write, no two alike once
// folded, no host function named like a built-in one, every type well formed.

/** Throws unless `name` can be written in a formula. */
const expectName = (name: string, what: string): string => {
  if (!isValidName(name)) {
    throw new TypeError(
      `formula: the ${what} name ${describe(name)} cannot be written in a formula; use letters, digits and _, in dot-separated parts that start with a letter or _, at most 64 characters, and no keyword (ve, veya, değil, doğru, yanlış, boş, içinde)`
    );
  }
  return foldName(name);
};

/** Throws when `key` is taken already. */
const expectFree = (
  key: string,
  name: string,
  taken: ReadonlyMap<string, { readonly name: string }>
): void => {
  const holder = taken.get(key);
  if (holder !== undefined) {
    throw new TypeError(
      `formula: ${describe(name)} and ${describe(holder.name)} are the same name in a formula, which ignores case and accents; rename one`
    );
  }
};

const recordOf = (
  value: unknown,
  what: string
): Readonly<Record<string, unknown>> => {
  if (value === undefined) return {};
  if (!isRecord(value)) {
    throw new TypeError(
      `formula: ${what} must be an object keyed by name, received ${describe(value)}`
    );
  }
  return value;
};

/** A checked copy of a variable declaration. */
const readDeclaration = (
  value: unknown,
  where: string
): VariableDeclaration => {
  const type = readValueType(value, where);
  const nullable = readNullable(
    (value as { readonly nullable?: unknown }).nullable,
    where
  );
  return Object.freeze({ ...type, nullable });
};

/** The host's variables by folded name. */
const readVariables = (value: unknown): Map<string, VariableEntry> => {
  const variables = new Map<string, VariableEntry>();
  for (const [name, declaration] of Object.entries(
    recordOf(value, "variables")
  )) {
    const key = expectName(name, "variable");
    expectFree(key, name, variables);
    variables.set(
      key,
      Object.freeze({
        name,
        key,
        declaration: readDeclaration(
          declaration,
          `the variable ${describe(name)}`
        ),
      })
    );
  }
  return variables;
};

const readParameters = (
  value: unknown,
  where: string
): readonly ParameterDeclaration[] => {
  if (!Array.isArray(value)) {
    throw new TypeError(
      `formula: ${where} needs a parameters array, received ${describe(value)}`
    );
  }
  const parameters = value as readonly unknown[];
  // Array.from visits a hole of a sparse array as undefined, which then fails the check; map
  // would skip it and leave a parameter no check and no call can read.
  return Object.freeze(
    Array.from({ length: parameters.length }, (_, index) =>
      readDeclaration(
        parameters[index],
        `parameter ${String(index + 1)} of ${where}`
      )
    )
  );
};

const readFunction = (
  name: string,
  key: string,
  value: unknown
): HostFunctionEntry => {
  const where = `the function ${describe(name)}`;
  if (!isRecord(value)) {
    throw new TypeError(
      `formula: ${where} must be an object with parameters, result and evaluate, received ${describe(value)}`
    );
  }
  const definition = value as Partial<FunctionDefinition>;
  if (typeof definition.evaluate !== "function") {
    throw new TypeError(
      `formula: ${where} needs an evaluate function, received ${describe(definition.evaluate)}`
    );
  }
  if (
    definition.summary !== undefined &&
    typeof definition.summary !== "string"
  ) {
    throw new TypeError(
      `formula: the summary of ${where} must be a string, received ${describe(definition.summary)}`
    );
  }
  return Object.freeze({
    name,
    key,
    parameters: readParameters(definition.parameters, where),
    result: readScalarType(definition.result, `the result of ${where}`),
    evaluate: definition.evaluate,
  });
};

/** The host's functions by folded name. */
const readFunctions = (value: unknown): Map<string, HostFunctionEntry> => {
  const functions = new Map<string, HostFunctionEntry>();
  for (const [name, definition] of Object.entries(
    recordOf(value, "functions")
  )) {
    const key = expectName(name, "function");
    const builtin = BUILTINS_BY_KEY.get(key);
    if (builtin !== undefined) {
      throw new TypeError(
        `formula: the function ${describe(name)} has the name of the built-in ${builtin.name}; choose another name`
      );
    }
    expectFree(key, name, functions);
    functions.set(key, readFunction(name, key, definition));
  }
  return functions;
};

/** The checked environment of `options`. */
const readEnvironment = (options: unknown): Environment => {
  if (!isRecord(options)) {
    throw new TypeError(
      `formula: expected an options object, received ${describe(options)}`
    );
  }
  return {
    variables: readVariables(options.variables),
    functions: readFunctions(options.functions),
  };
};

export { expectFree, expectName, readEnvironment };
