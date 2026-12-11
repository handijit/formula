import {
  MAX_DEPTH,
  MAX_DIGITS,
  MAX_NAME_LENGTH,
  MAX_SCALE,
  MAX_SOURCE_LENGTH,
} from "../constants/limits.constants";

/** The bounds of the language, for an editor's input and a host's declarations. */
const FORMULA_LIMITS = Object.freeze({
  /** The longest formula text, in UTF-16 code units. */
  sourceLength: MAX_SOURCE_LENGTH,
  /** The deepest nesting of parentheses, lists, calls and operators. */
  depth: MAX_DEPTH,
  /** The most digits a number may be written with. */
  digits: MAX_DIGITS,
  /** The longest name. */
  nameLength: MAX_NAME_LENGTH,
  /** The deepest scale of a number the host passes or gets back. */
  scale: MAX_SCALE,
});

export default FORMULA_LIMITS;
