import type { PlainValue } from "./plain-value.js";
import type { RuleCall } from "./steps-of.js";

const sameCall = ({ rule, values }: RuleCall): string => JSON.stringify([rule, Object.entries(values).sort(([one], [other]) => one.localeCompare(other))]);

const distinct = (values: PlainValue[]): PlainValue[] => [...new Map(values.map((value) => [JSON.stringify(value), value])).values()];

/** Every call the values of a rule's variables can make, whether or not a step of the model makes it. */
function callsOfRule(rule: string, made: RuleCall[]): RuleCall[] {
  const variables = Object.keys(made[0]?.values ?? {});

  return variables
    .reduce<Array<Record<string, PlainValue>>>(
      (sofar, variable) => sofar.flatMap((chosen) => distinct(made.map(({ values }) => values[variable] as PlainValue)).map((value) => ({ ...chosen, [variable]: value }))),
      [{}],
    )
    .map((values) => ({ rule, values }));
}

/** The calls the model does not allow in one state: every rule with every value its variables take anywhere, less the calls that are steps from this state. */
export function forbiddenCalls(allowedHere: RuleCall[], madeAnywhere: RuleCall[]): RuleCall[] {
  const allowed = new Set(allowedHere.map(sameCall));
  const rules = [...new Set(madeAnywhere.map(({ rule }) => rule))];

  return rules.flatMap((rule) => callsOfRule(rule, madeAnywhere.filter((call) => call.rule === rule))).filter((call) => !allowed.has(sameCall(call)));
}
