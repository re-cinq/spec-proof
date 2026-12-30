import { entriesOf, spelled, type PlainState, type PlainValue } from "./plain-value.js";

interface RequestPattern {
  fact: string;
  args: string[];
}

const escaped = (name: string): string => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const afterLastDot = (name: string): string => name.slice(name.lastIndexOf(".") + 1);

const VARIABLE = /^[A-Z][A-Z0-9-]*'*$/;

/** Where a rule's left-hand side names a request with plain arguments; a request with a nested term is not recognised, so its calls are tried. */
export function requestsIn(left: string, requests: string[]): RequestPattern[] {
  return requests.flatMap((fact) => {
    const applied = [...left.matchAll(new RegExp(`(?<![\\w.])${escaped(fact)}\\(([^()]*)\\)`, "g"))].map(([, args = ""]) => ({ fact, args: args.split(",").map((arg) => arg.trim()) }));
    const bare = new RegExp(`(?<![\\w.])${escaped(fact)}(?![\\w(.])`).test(left) ? [{ fact, args: [] }] : [];

    return [...applied, ...bare];
  });
}

const argumentsOf = (entry: PlainValue, count: number): PlainValue[] => (count === 1 || !Array.isArray(entry) ? [entry] : entry);

function fits(argument: string, held: PlainValue | undefined, values: Record<string, PlainValue>): boolean {
  if (Object.hasOwn(values, argument)) {
    return spelled(values[argument]) === spelled(held);
  }

  return VARIABLE.test(argument) || spelled(afterLastDot(argument)) === spelled(held);
}

const holds = ({ fact, args }: RequestPattern, values: Record<string, PlainValue>, state: PlainState): boolean =>
  entriesOf(state, fact).some((entry) => args.every((argument, position) => fits(argument, argumentsOf(entry, args.length)[position], values)));

/** Whether the state holds every request the rule waits for, for these values: a call nothing asked for is no refusal of the code. */
export const isAsked = (left: string, requests: string[], values: Record<string, PlainValue>, state: PlainState): boolean =>
  requestsIn(left, requests).every((pattern) => holds(pattern, values, state));
