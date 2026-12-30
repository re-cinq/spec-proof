import type { MetaTerm } from "./meta-term.js";

export type PlainValue = string | number | boolean | PlainValue[] | { [name: string]: PlainValue };
/** A soup keyed by fact name; a fact that occurs twice gives two entries. */
export type PlainState = Record<string, PlainValue[]>;
/** The sorts whose values are states: what they hold are bags of facts. */
export const SOUP_SORTS = ["Soup", "State"];

const afterLastDot = (name: string): string => name.slice(name.lastIndexOf(".") + 1);

const STRING_PIECE = /\\([0-7]{3})|\\([\s\S])|[^\\]+/g;

const ESCAPED: Record<string, string> = { n: "\n", t: "\t", r: "\r", f: "\f", v: "\v", a: "\u0007", b: "\b" };

/** Maude prints every byte outside ASCII as an octal escape, so the text is rebuilt from bytes. */
const unquoted = (body: string): string =>
  Buffer.concat(
    [...body.matchAll(STRING_PIECE)].map(([piece, octal, escaped]) =>
      octal === undefined ? Buffer.from(escaped === undefined ? piece : (ESCAPED[escaped] ?? escaped)) : Buffer.from([parseInt(octal, 8)]),
    ),
  ).toString("utf8");

function plainConstant(symbol: string): PlainValue {
  if (symbol.startsWith('"')) {
    return unquoted(symbol.slice(1, symbol.lastIndexOf('"')));
  }
  const name = symbol.slice(0, symbol.lastIndexOf("."));
  const sort = afterLastDot(symbol);

  if (sort === "Bool") {
    return name === "true";
  }

  return /^-?\d+(\.\d+)?(e[+-]?\d+)?$/.test(name) ? Number(name) : afterLastDot(name);
}

const SUCCESSORS = /^s_(?:\^(\d+))?$/;

export function plainValue({ symbol, args }: MetaTerm): PlainValue {
  const [first, ...others] = args.map(plainValue);
  const successors = SUCCESSORS.exec(symbol);

  if (first === undefined) {
    return plainConstant(symbol);
  }
  if (successors && typeof first === "number") {
    return first + Number(successors[1] ?? 1);
  }
  if (symbol === "-_" && typeof first === "number") {
    return -first;
  }

  return { [symbol]: others.length === 0 ? first : [first, ...others] };
}

const factsOf = (soup: MetaTerm): MetaTerm[] => {
  if (soup.symbol === "{_}") {
    return soup.args.flatMap(factsOf);
  }
  if (soup.symbol === "__") {
    return soup.args;
  }

  return soup.symbol === "none.Soup" ? [] : [soup];
};

function plainFact(fact: MetaTerm): [string, PlainValue] {
  const value = plainValue(fact);

  return typeof value === "object" && !Array.isArray(value) ? (Object.entries(value)[0] as [string, PlainValue]) : [String(value), true];
}

export function plainState(state: MetaTerm): PlainState {
  const entries = new Map<string, PlainValue[]>();

  factsOf(state)
    .map(plainFact)
    .forEach(([name, value]) => entries.set(name, [...(entries.get(name) ?? []), value]));

  return Object.fromEntries(entries);
}

const ordered = (value: unknown): unknown => {
  if (Array.isArray(value)) {
    return value.map(ordered);
  }
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).sort(([left], [right]) => left.localeCompare(right)).map(([key, inner]) => [key, ordered(inner)]));
  }

  return value;
};

/** One spelling for a value whatever order its keys were written in, so two values can be compared as text. */
export const spelled = (value: unknown): string => JSON.stringify(ordered(value)) ?? "undefined";

/** A value fixed as it is compared now: read back from its spelling, so that nothing of the live value is left in it. */
export const frozen = (value: unknown): unknown => (spelled(value) === "undefined" ? undefined : JSON.parse(spelled(value)));

/** The entries of one fact as a bag: order never counts in a soup. */
export const bagOf = (entries: readonly unknown[]): string[] => entries.map(spelled).sort();

export const sameBag = (left: readonly unknown[], right: readonly unknown[]): boolean => spelled(bagOf(left)) === spelled(bagOf(right));

/** A fact may be named "constructor", which every object answers to. */
export const entriesOf = (state: PlainState, name: string): PlainValue[] => (Object.hasOwn(state, name) ? (state[name] ?? []) : []);

export const sameState = (left: PlainState, right: PlainState): boolean =>
  [...new Set([...Object.keys(left), ...Object.keys(right)])].every((name) => sameBag(entriesOf(left, name), entriesOf(right, name)));
