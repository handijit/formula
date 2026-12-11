import type { TypeName } from "../constants/texts.constants";
import type { ScalarType, ValueType } from "../types/values";

// The types the checker reasons with. A number has no scale here: inside a formula it is exact.
// `error` is the type of a part that already has an issue; whatever it touches stays quiet, so
// one mistake is reported once.

type ScalarKind = ScalarType["type"];

type StaticType =
  | ScalarKind
  | "null"
  | "error"
  /** A list of one kind, or `null` for the empty list `[]`, which fits any list. */
  | { readonly list: ScalarKind | null };

const isList = (
  type: StaticType
): type is { readonly list: ScalarKind | null } => typeof type === "object";

const staticTypeOf = (type: ValueType): StaticType =>
  type.type === "list" ? { list: type.item.type } : type.type;

/** The type as messages name it; never asked of `error`. */
const nameOf = (type: StaticType): TypeName => {
  if (!isList(type)) return type as TypeName;
  return type.list === null ? "list" : `${type.list}-list`;
};

/**
 * The one type both sides can be (`boş` fits anything, `[]` fits any list), or `undefined`
 * when they differ.
 */
const unify = (left: StaticType, right: StaticType): StaticType | undefined => {
  if (left === "error" || right === "error") return "error";
  if (left === "null") return right;
  if (right === "null") return left;
  if (isList(left) && isList(right)) {
    if (left.list === null) return right;
    if (right.list === null || left.list === right.list) return left;
    return undefined;
  }
  return left === right ? left : undefined;
};

export type { ScalarKind, StaticType };
export { isList, nameOf, staticTypeOf, unify };
