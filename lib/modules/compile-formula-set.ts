import type { Node, NodeOf } from "../types/ast";
import type {
  CompileSetResult,
  Formula,
  FormulaEnvironment,
} from "../types/formula";
import type { FormulaSetIssue } from "../types/issues";
import type { Environment, VariableEntry } from "../types/program";
import type { ScalarType } from "../types/values";
import { checkFormula } from "../core/Checker";
import { describe, isRecord } from "../helpers/describe.helper";
import {
  expectFree,
  expectName,
  readEnvironment,
} from "../helpers/environment.helper";
import { readScalarType } from "../helpers/declared-types.helper";
import { attempt, issueAt } from "../helpers/issue.helper";
import { parseFormula } from "../core/Parser";
import { namesIn } from "../helpers/walk.helper";
import { TEXTS } from "../constants/texts.constants";
import { formulaOf } from "../helpers/formula-object.helper";

// A set of named formulas that read one another, such as a quotation's calculation template:
// `ara_toplam`, then `kdv` from it, then `toplam` from both. Each formula reads the others as
// variables of their declared types, rounded to their scales, so that a total adds up exactly
// what is shown. The set is checked as a whole: every formula, and the cycles among them.

type Member = {
  readonly name: string;
  readonly key: string;
  readonly index: number;
  readonly source: string;
  readonly result: ScalarType;
  root?: Node;
  references: NodeOf<"name">[];
};

const readMembers = (
  definitions: unknown,
  environment: Environment
): Map<string, Member> => {
  if (!isRecord(definitions)) {
    throw new TypeError(
      `compileFormulaSet: definitions must be an object keyed by formula name, received ${describe(definitions)}`
    );
  }
  const members = new Map<string, Member>();
  Object.entries(definitions).forEach(([name, definition], index) => {
    const key = expectName(name, "formula");
    expectFree(key, name, environment.variables);
    expectFree(key, name, members);
    const where = `the formula ${describe(name)}`;
    if (!isRecord(definition) || typeof definition.source !== "string") {
      throw new TypeError(
        `compileFormulaSet: ${where} must be { source: string, result }, received ${describe(definition)}`
      );
    }
    const result = readScalarType(definition.result, `the result of ${where}`);
    members.set(key, {
      name,
      key,
      index,
      source: definition.source,
      result,
      references: [],
    });
  });
  return members;
};

/** A ring's issue, at the reference that closes it, in its first formula. */
const cycleIssue = (ring: readonly Member[]): FormulaSetIssue => {
  const first = ring[0] as Member;
  const closing = (ring[1] ?? first).key;
  const at = first.references.find(
    (candidate) => candidate.key === closing
  ) as NodeOf<"name">;
  const names = [...ring, first].map((step) => step.name);
  return {
    ...issueAt("cycle", TEXTS.cycle(names), at.start, at.end),
    formula: first.name,
  };
};

/**
 * The strongly connected component of every formula that is on a cycle with another formula,
 * by Tarjan's algorithm, without recursion so that a long chain of formulas cannot overflow the
 * stack. A formula outside the map is on no such cycle.
 */
const cycleComponents = (
  members: ReadonlyMap<string, Member>
): Map<string, string> => {
  // Each component is named by its root, the formula the search entered it by.
  const components = new Map<string, string>();
  const order = new Map<string, number>();
  const low = new Map<string, number>();
  const stack: string[] = [];
  const stacked = new Set<string>();
  type Frame = { readonly key: string; readonly next: Iterator<string> };
  const frames: Frame[] = [];
  const enter = (key: string): void => {
    order.set(key, order.size);
    low.set(key, order.size - 1);
    stack.push(key);
    stacked.add(key);
    const { references } = members.get(key) as Member;
    frames.push({ key, next: references.map((node) => node.key).values() });
  };
  const lower = (key: string, value: number): void => {
    low.set(key, Math.min(low.get(key) as number, value));
  };
  for (const root of members.keys()) {
    if (order.has(root)) continue;
    enter(root);
    while (frames.length > 0) {
      const frame = frames[frames.length - 1] as Frame;
      const step = frame.next.next();
      if (step.done !== true) {
        if (!order.has(step.value)) enter(step.value);
        else if (stacked.has(step.value))
          lower(frame.key, order.get(step.value) as number);
        continue;
      }
      frames.pop();
      const parent = frames[frames.length - 1];
      if (parent !== undefined) lower(parent.key, low.get(frame.key) as number);
      if (low.get(frame.key) !== order.get(frame.key)) continue;
      const component: string[] = [];
      let key: string;
      do {
        key = stack.pop() as string;
        stacked.delete(key);
        component.push(key);
      } while (key !== frame.key);
      if (component.length > 1) {
        for (const member of component) components.set(member, frame.key);
      }
    }
  }
  return components;
};

/**
 * The shortest ring from `start` back to itself. `start` is on a cycle, so there is one, and it
 * stays inside the component of `start`: the search does not leave it.
 */
const shortestRing = (
  start: Member,
  members: ReadonlyMap<string, Member>,
  components: ReadonlyMap<string, string>
): Member[] => {
  const component = components.get(start.key);
  const previous = new Map<string, Member>();
  const queue: Member[] = [start];
  for (let index = 0; ; index += 1) {
    const member = queue[index] as Member;
    for (const { key } of member.references) {
      if (key === start.key) {
        const ring = [member];
        while (ring[0] !== start)
          ring.unshift(previous.get((ring[0] as Member).key) as Member);
        return ring;
      }
      if (previous.has(key) || components.get(key) !== component) continue;
      previous.set(key, member);
      queue.push(members.get(key) as Member);
    }
  }
};

/**
 * Each cycle a depth-first search closes, then the shortest ring of every formula on a cycle
 * still unnamed (`a` reads `b` and `c`, both read `d`, `d` reads `a`: `c`), from its first
 * defined formula. Listing every distinct cycle could take exponential time. Neither search
 * recurses, and a formula on no cycle is not searched again, so a long chain of formulas costs
 * time in proportion to its length.
 */
const findCycles = (
  members: ReadonlyMap<string, Member>
): FormulaSetIssue[] => {
  const issues: FormulaSetIssue[] = [];
  const named = new Set<string>();
  const report = (ring: readonly Member[]): void => {
    for (const step of ring) named.add(step.key);
    issues.push(cycleIssue(ring));
  };
  const state = new Map<string, "open" | "done">();
  type Frame = { readonly member: Member; readonly next: Iterator<string> };
  const path: Member[] = [];
  const frames: Frame[] = [];
  const enter = (member: Member): void => {
    state.set(member.key, "open");
    path.push(member);
    // A formula may read the same formula more than once (`a + a`); each formula it reads is
    // followed once, so that a cycle closed twice is reported once.
    const keys = new Set(member.references.map(({ key }) => key));
    frames.push({ member, next: keys.values() });
  };
  for (const root of members.values()) {
    if (state.has(root.key)) continue;
    enter(root);
    while (frames.length > 0) {
      const frame = frames[frames.length - 1] as Frame;
      const step = frame.next.next();
      if (step.done === true) {
        frames.pop();
        path.pop();
        state.set(frame.member.key, "done");
        continue;
      }
      const target = members.get(step.value) as Member;
      const seen = state.get(target.key);
      if (seen === "open") {
        report(path.slice(path.indexOf(target)));
      } else if (seen === undefined) {
        enter(target);
      }
    }
  }
  if (issues.length === 0) return issues;
  const components = cycleComponents(members);
  for (const member of members.values()) {
    if (named.has(member.key) || !components.has(member.key)) continue;
    const ring = shortestRing(member, members, components);
    const first = ring.reduce((earliest, step) =>
      step.index < earliest.index ? step : earliest
    );
    const from = ring.indexOf(first);
    report([...ring.slice(from), ...ring.slice(0, from)]);
  }
  return issues;
};

/**
 * Every formula after the formulas it reads; the definition order where nothing decides. A
 * depth-first walk without recursion: a long chain of formulas cannot overflow the stack.
 */
const evaluationOrder = (members: ReadonlyMap<string, Member>): string[] => {
  const order: string[] = [];
  const placed = new Set<string>();
  type Frame = { readonly member: Member; next: number };
  for (const root of members.values()) {
    if (placed.has(root.key)) continue;
    placed.add(root.key);
    const frames: Frame[] = [{ member: root, next: 0 }];
    while (frames.length > 0) {
      const frame = frames[frames.length - 1] as Frame;
      const reference = frame.member.references[frame.next];
      if (reference === undefined) {
        order.push(frame.member.name);
        frames.pop();
        continue;
      }
      frame.next += 1;
      if (placed.has(reference.key)) continue;
      placed.add(reference.key);
      frames.push({ member: members.get(reference.key) as Member, next: 0 });
    }
  }
  return order;
};

/**
 * Compiles named formulas that may read one another by name. Checks each formula as
 * `compileFormula` does, with the other formulas as variables of their result types, and reports
 * the cycles (`a` reads `b`, `b` reads `a`) so that every formula on one is named. On success the set holds the formulas and the
 * order they are evaluated in. Throws only for the host's mistakes, as `compileFormula`
 * does, and when a formula's name is not a writable name or is the name of a variable.
 */
const compileFormulaSet = (
  definitions: Readonly<
    Record<string, { readonly source: string; readonly result: ScalarType }>
  >,
  options: FormulaEnvironment = {}
): CompileSetResult => {
  const environment = readEnvironment(options);
  const members = readMembers(definitions, environment);
  const variables = new Map<string, VariableEntry>(environment.variables);
  for (const member of members.values()) {
    variables.set(member.key, {
      name: member.name,
      key: member.key,
      declaration: Object.freeze({ ...member.result, nullable: true }),
    });
  }
  const combined: Environment = { variables, functions: environment.functions };

  const issues: FormulaSetIssue[] = [];
  for (const member of members.values()) {
    const parsed = attempt(() => parseFormula(member.source));
    if (!parsed.ok) {
      issues.push({ ...parsed.issue, formula: member.name });
      continue;
    }
    member.root = parsed.value;
    member.references = namesIn(member.root).filter((node) =>
      members.has(node.key)
    );
  }
  issues.push(...findCycles(members));
  const formulas: [string, Formula][] = [];
  for (const member of members.values()) {
    if (member.root === undefined) continue;
    const outcome = checkFormula(member.root, combined, member.result);
    for (const issue of outcome.issues)
      issues.push({ ...issue, formula: member.name });
    formulas.push([
      member.name,
      formulaOf(member.source, member.root, member.result, outcome),
    ]);
  }

  if (issues.length > 0) {
    const positions = new Map(
      [...members.values()].map((member) => [member.name, member.index])
    );
    const indexOf = (issue: FormulaSetIssue): number =>
      positions.get(issue.formula) as number;
    issues.sort(
      (left, right) =>
        indexOf(left) - indexOf(right) || left.start - right.start
    );
    return {
      ok: false,
      issues: Object.freeze(issues.map((issue) => Object.freeze(issue))),
    };
  }
  return {
    ok: true,
    set: Object.freeze({
      order: Object.freeze(evaluationOrder(members)),
      formulas: Object.freeze(Object.fromEntries(formulas)),
    }),
  };
};

export default compileFormulaSet;
