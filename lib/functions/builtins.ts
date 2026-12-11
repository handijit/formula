import type { Builtin } from "./builtin";
import { DATE_FUNCTIONS } from "./dates";
import { LOGIC_FUNCTIONS } from "./logic";
import { NUMBER_FUNCTIONS } from "./numbers";
import { TEXT_FUNCTIONS } from "./texts";

/** Every function of the language, in the order a formula editor lists them. */
const BUILTINS: readonly Builtin[] = [
  ...LOGIC_FUNCTIONS,
  ...NUMBER_FUNCTIONS,
  ...TEXT_FUNCTIONS,
  ...DATE_FUNCTIONS,
];

/** The functions by folded name. */
const BUILTINS_BY_KEY: ReadonlyMap<string, Builtin> = new Map(
  BUILTINS.map((entry) => [entry.key, entry])
);

export { BUILTINS, BUILTINS_BY_KEY };
