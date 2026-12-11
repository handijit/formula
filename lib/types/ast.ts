import type { Rational } from "../helpers/rational.helper";

// The tree the parser builds and the checker and evaluator walk. Every node spans its text:
// `start` and `end` are string indexes of the formula, `end` exclusive.

type Span = { readonly start: number; readonly end: number };

type ComparisonOperator = "=" | "<>" | "<" | "<=" | ">" | ">=";

type Node = Span &
  (
    | { readonly kind: "number"; readonly value: Rational }
    | { readonly kind: "text"; readonly value: string }
    | { readonly kind: "boolean"; readonly value: boolean }
    | { readonly kind: "null" }
    /** A variable: `name` as written, `key` its fold. */
    | { readonly kind: "name"; readonly name: string; readonly key: string }
    /** A call: `nameEnd` is where the function's name ends, for an issue about the name. */
    | {
        readonly kind: "call";
        readonly name: string;
        readonly key: string;
        readonly nameEnd: number;
        readonly args: readonly Node[];
      }
    | { readonly kind: "list"; readonly items: readonly Node[] }
    | { readonly kind: "negate"; readonly operand: Node }
    | { readonly kind: "not"; readonly operand: Node }
    | {
        readonly kind: "logical";
        readonly operator: "and" | "or";
        readonly left: Node;
        readonly right: Node;
      }
    | {
        readonly kind: "arithmetic";
        readonly operator: "+" | "-" | "*" | "/";
        readonly left: Node;
        readonly right: Node;
      }
    | { readonly kind: "concat"; readonly left: Node; readonly right: Node }
    | {
        readonly kind: "compare";
        readonly operator: ComparisonOperator;
        readonly left: Node;
        readonly right: Node;
      }
    | { readonly kind: "in"; readonly left: Node; readonly right: Node }
  );

/** The node of one kind. */
type NodeOf<Kind extends Node["kind"]> = Extract<Node, { readonly kind: Kind }>;

export type { ComparisonOperator, Node, NodeOf };
