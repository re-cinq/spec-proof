import type { PlainValue } from "./plain-value.js";
import type { RuleCall } from "./steps-of.js";

const sameCall = ({ rule, values }: RuleCall): string => JSON.stringify([rule, Object.entries(values).sort(([one], [other]) => one.localeCompare(other))]);

const distinct = (values: PlainValue[]): PlainValue[] => [...new Map(values.map((value) => [JSON.stringify(value), value])).values()];

/** The constants the model declares for a variable of a rule, by rule and then by variable. */
export type DeclaredValues = Record<string, Record<string, PlainValue[]>>;

/** Every call the values of a rule's variables can make, whether or not a step of the model makes it. */
function callsOfRule(rule: string, made: RuleCall[], declared: Record<string, PlainValue[]>): RuleCall[] {
  const variables = Object.keys(made[0]?.values ?? {});
  const valuesOf = (variable: string): PlainValue[] => distinct([...made.map(({ values }) => values[variable] as PlainValue), ...(declared[variable] ?? [])]);

  return variables
    .reduce<Array<Record<string, PlainValue>>>((sofar, variable) => sofar.flatMap((chosen) => valuesOf(variable).map((value) => ({ ...chosen, [variable]: value }))), [{}])
    .map((values) => ({ rule, values }));
}

/** The calls the model does not allow in one state: every rule with every value its variables take anywhere or the model declares for them, less the calls that are steps from this state. */
export function forbiddenCalls(allowedHere: RuleCall[], madeAnywhere: RuleCall[], declared: DeclaredValues = {}): RuleCall[] {
  const allowed = new Set(allowedHere.map(sameCall));
  const rules = [...new Set(madeAnywhere.map(({ rule }) => rule))];

  return rules
    .flatMap((rule) => callsOfRule(rule, madeAnywhere.filter((call) => call.rule === rule), declared[rule] ?? {}))
    .filter((call) => !allowed.has(sameCall(call)));
}
