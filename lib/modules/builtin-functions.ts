import type { FunctionInfo } from "../types/functions";
import { BUILTINS } from "../functions/builtins";

/** The built-in functions with their signatures and Turkish summaries, for a formula editor. */
const BUILTIN_FUNCTIONS: readonly FunctionInfo[] = Object.freeze(
  BUILTINS.map(({ name, signature, summary }) =>
    Object.freeze({ name, signature, summary })
  )
);

export default BUILTIN_FUNCTIONS;
