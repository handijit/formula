import type { Node, NodeOf } from "../types/ast";

/** The direct parts of a node, left to right. */
const childrenOf = (node: Node): readonly Node[] => {
  switch (node.kind) {
    case "call":
      return node.args;
    case "list":
      return node.items;
    case "negate":
    case "not":
      return [node.operand];
    case "arithmetic":
    case "concat":
    case "compare":
    case "in":
    case "logical":
      return [node.left, node.right];
    default:
      return [];
  }
};

/** Every name the tree reads (not the functions it calls), in the order written. */
const namesIn = (root: Node): NodeOf<"name">[] => {
  const names: NodeOf<"name">[] = [];
  // A stack instead of recursion; children are pushed in reverse so they come out in order.
  const pending: Node[] = [root];
  while (pending.length > 0) {
    const node = pending.pop() as Node;
    if (node.kind === "name") names.push(node);
    pending.push(...[...childrenOf(node)].reverse());
  }
  return names;
};

export { namesIn };
