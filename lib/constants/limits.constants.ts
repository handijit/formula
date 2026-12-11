// The bounds of the language. Each keeps a hostile formula cheap: the text's length, the nesting
// (and so the depth of every recursion over the tree), a number's digits and a name's length.

/** The longest formula text, in UTF-16 code units. */
const MAX_SOURCE_LENGTH = 10_000;

/** The deepest nesting, and the deepest tree. */
const MAX_DEPTH = 100;

/** The most digits a number may be written with. */
const MAX_DIGITS = 30;

/** The longest name, so that an editor's message and a lookup stay small. */
const MAX_NAME_LENGTH = 64;

/** The deepest scale: past 20 digits no safe integer has anything left of the point. */
const MAX_SCALE = 20;

export { MAX_DEPTH, MAX_DIGITS, MAX_NAME_LENGTH, MAX_SCALE, MAX_SOURCE_LENGTH };
