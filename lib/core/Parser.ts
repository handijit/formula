import type { ComparisonOperator, Node } from "../types/ast";
import { MAX_DEPTH, MAX_SOURCE_LENGTH } from "../constants/limits.constants";
import { TEXTS } from "../constants/texts.constants";
import { fail } from "../helpers/issue.helper";
import { tokenize } from "../helpers/lexer.helper";
import type { Punctuation, Token } from "../helpers/lexer.helper";
import { keywordOf } from "../helpers/names.helper";

// Recursive descent over the tokens, loosest binding first:
//
//   veya  <  ve  <  değil  <  = <> < <= > >= içinde  <  &  <  + -  <  * /  <  unary -
//
// A comparison does not chain (a < b < c is a mistake, not a test), and every nesting, whether
// parentheses, a call, a list, a `değil` or a minus, counts towards one depth limit, as does
// the depth of the tree a long chain of operators builds, so neither the parser nor the
// recursive checker and evaluator can be driven into a stack overflow.

const COMPARISONS: ReadonlySet<Punctuation> = new Set([
  "=",
  "<>",
  "<",
  "<=",
  ">",
  ">=",
]);

class Parser {
  private readonly source: string;
  private readonly tokens: Token[];
  private position = 0;
  private nesting = 0;
  // The depth of each composite node's tree, so that a new node's depth is one step away.
  private readonly depths = new WeakMap<Node, number>();

  constructor(source: string) {
    this.source = source;
    this.tokens = tokenize(source);
  }

  parse(): Node {
    const root = this.parseOr();
    const next = this.peek();
    if (next.type !== "end") {
      fail(
        "unexpected-token",
        TEXTS.unexpectedTokenAfter(this.textOf(next)),
        next.start,
        next.end
      );
    }
    return root;
  }

  private peek(): Token {
    return this.tokens[this.position] as Token;
  }

  private advance(): Token {
    const token = this.peek();
    this.position += 1;
    return token;
  }

  private textOf(token: Token): string {
    return this.source.slice(token.start, token.end);
  }

  private isPunctuation(value: Punctuation): boolean {
    const token = this.peek();
    return token.type === "punctuation" && token.value === value;
  }

  private isKeyword(keyword: "and" | "or" | "not" | "in"): boolean {
    const token = this.peek();
    return token.type === "name" && keywordOf(token.key) === keyword;
  }

  /** Records `node`, one level deeper than the deepest of `children`. */
  private built(node: Node, children: readonly Node[]): Node {
    let depth = 1;
    for (const child of children) {
      depth = Math.max(depth, (this.depths.get(child) ?? 1) + 1);
    }
    if (depth > MAX_DEPTH) {
      fail("too-deep", TEXTS.tooDeep(MAX_DEPTH), node.start, node.end);
    }
    this.depths.set(node, depth);
    return node;
  }

  /** Runs `parse` one nesting level down; `token` is where the level opens. */
  private nested<T>(token: Token, parse: () => T): T {
    this.nesting += 1;
    if (this.nesting > MAX_DEPTH) {
      fail("too-deep", TEXTS.tooDeep(MAX_DEPTH), token.start, token.end);
    }
    const result = parse();
    this.nesting -= 1;
    return result;
  }

  private parseOr(): Node {
    let left = this.parseAnd();
    while (this.isKeyword("or")) {
      this.advance();
      const right = this.parseAnd();
      left = this.built(
        {
          kind: "logical",
          operator: "or",
          left,
          right,
          start: left.start,
          end: right.end,
        },
        [left, right]
      );
    }
    return left;
  }

  private parseAnd(): Node {
    let left = this.parseNot();
    while (this.isKeyword("and")) {
      this.advance();
      const right = this.parseNot();
      left = this.built(
        {
          kind: "logical",
          operator: "and",
          left,
          right,
          start: left.start,
          end: right.end,
        },
        [left, right]
      );
    }
    return left;
  }

  private parseNot(): Node {
    if (!this.isKeyword("not")) return this.parseComparison();
    const token = this.advance();
    const operand = this.nested(token, () => this.parseNot());
    return this.built(
      { kind: "not", operand, start: token.start, end: operand.end },
      [operand]
    );
  }

  private comparisonAhead(): ComparisonOperator | "in" | undefined {
    if (this.isKeyword("in")) return "in";
    const token = this.peek();
    return token.type === "punctuation" && COMPARISONS.has(token.value)
      ? (token.value as ComparisonOperator)
      : undefined;
  }

  private parseComparison(): Node {
    const left = this.parseConcat();
    const operator = this.comparisonAhead();
    if (operator === undefined) return left;
    this.advance();
    const right = this.parseConcat();
    if (this.comparisonAhead() !== undefined) {
      const next = this.peek();
      fail(
        "chained-comparison",
        TEXTS.chainedComparison(),
        next.start,
        next.end
      );
    }
    const span = { start: left.start, end: right.end };
    return this.built(
      operator === "in"
        ? { kind: "in", left, right, ...span }
        : { kind: "compare", operator, left, right, ...span },
      [left, right]
    );
  }

  private parseConcat(): Node {
    let left = this.parseAdditive();
    while (this.isPunctuation("&")) {
      this.advance();
      const right = this.parseAdditive();
      left = this.built(
        { kind: "concat", left, right, start: left.start, end: right.end },
        [left, right]
      );
    }
    return left;
  }

  private parseAdditive(): Node {
    let left = this.parseTerm();
    while (this.isPunctuation("+") || this.isPunctuation("-")) {
      const operator = this.advance();
      const right = this.parseTerm();
      left = this.built(
        {
          kind: "arithmetic",
          operator:
            operator.type === "punctuation" && operator.value === "+"
              ? "+"
              : "-",
          left,
          right,
          start: left.start,
          end: right.end,
        },
        [left, right]
      );
    }
    return left;
  }

  private parseTerm(): Node {
    let left = this.parseUnary();
    while (this.isPunctuation("*") || this.isPunctuation("/")) {
      const operator = this.advance();
      const right = this.parseUnary();
      left = this.built(
        {
          kind: "arithmetic",
          operator:
            operator.type === "punctuation" && operator.value === "*"
              ? "*"
              : "/",
          left,
          right,
          start: left.start,
          end: right.end,
        },
        [left, right]
      );
    }
    return left;
  }

  private parseUnary(): Node {
    if (!this.isPunctuation("-")) return this.parsePrimary();
    const token = this.advance();
    const operand = this.nested(token, () => this.parseUnary());
    return this.built(
      { kind: "negate", operand, start: token.start, end: operand.end },
      [operand]
    );
  }

  /** `close` after a nested part, or the message for the `open` it leaves unclosed. */
  private expectClose(open: Token, close: ")" | "]"): Token {
    if (this.isPunctuation(close)) return this.advance();
    const next = this.peek();
    if (next.type === "end") {
      fail(
        "unexpected-end",
        close === ")" ? TEXTS.missingParenthesis() : TEXTS.missingBracket(),
        open.start,
        open.end
      );
    }
    return fail(
      "unexpected-token",
      TEXTS.unexpectedTokenAfter(this.textOf(next)),
      next.start,
      next.end
    );
  }

  /** Values separated by `;` up to `close`, which may come at once. */
  private parseItems(
    open: Token,
    close: ")" | "]"
  ): {
    items: Node[];
    end: number;
  } {
    return this.nested(open, () => {
      const items: Node[] = [];
      if (!this.isPunctuation(close)) {
        items.push(this.parseOr());
        while (this.isPunctuation(";")) {
          this.advance();
          items.push(this.parseOr());
        }
      }
      return { items, end: this.expectClose(open, close).end };
    });
  }

  private parsePrimary(): Node {
    const token = this.advance();
    switch (token.type) {
      case "number":
        return {
          kind: "number",
          value: token.value,
          start: token.start,
          end: token.end,
        };
      case "text":
        return {
          kind: "text",
          value: token.value,
          start: token.start,
          end: token.end,
        };
      case "name":
        return this.parseName(token);
      case "punctuation":
        if (token.value === "(") {
          const inner = this.nested(token, () => this.parseOr());
          const close = this.expectClose(token, ")");
          // The parentheses only group: the node spans them and keeps its depth.
          const grouped: Node = {
            ...inner,
            start: token.start,
            end: close.end,
          };
          this.depths.set(grouped, this.depths.get(inner) ?? 1);
          return grouped;
        }
        if (token.value === "[") {
          const { items, end } = this.parseItems(token, "]");
          return this.built(
            { kind: "list", items, start: token.start, end },
            items
          );
        }
        return fail(
          "unexpected-token",
          TEXTS.expectedValue(),
          token.start,
          token.end
        );
      case "end":
        return fail(
          "unexpected-end",
          TEXTS.unexpectedEnd(),
          token.start,
          token.end
        );
    }
  }

  private parseName(token: Extract<Token, { type: "name" }>): Node {
    const span = { start: token.start, end: token.end };
    switch (keywordOf(token.key)) {
      case "true":
        return { kind: "boolean", value: true, ...span };
      case "false":
        return { kind: "boolean", value: false, ...span };
      case "null":
        return { kind: "null", ...span };
      case undefined:
        break;
      default:
        return fail(
          "unexpected-token",
          TEXTS.expectedValue(),
          token.start,
          token.end
        );
    }
    if (!this.isPunctuation("(")) {
      return { kind: "name", name: token.name, key: token.key, ...span };
    }
    const open = this.advance();
    const { items, end } = this.parseItems(open, ")");
    return this.built(
      {
        kind: "call",
        name: token.name,
        key: token.key,
        nameEnd: token.end,
        args: items,
        start: token.start,
        end,
      },
      items
    );
  }
}

/** The tree of `source`; throws an `IssueSignal` at the first mistake. */
const parseFormula = (source: string): Node => {
  if (source.length > MAX_SOURCE_LENGTH) {
    fail(
      "too-long",
      TEXTS.tooLong(MAX_SOURCE_LENGTH),
      MAX_SOURCE_LENGTH,
      source.length
    );
  }
  if (source.trim() === "") fail("empty", TEXTS.empty(), 0, source.length);
  return new Parser(source).parse();
};

export { parseFormula };
