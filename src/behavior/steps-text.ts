import { spelled, type PlainValue } from "./plain-value.js";
import type { ModelSteps } from "./steps-of.js";

export interface UnusedValues {
  rule: string;
  variable: string;
  values: PlainValue[];
}

/** The constants the model declares for a variable of a rule and that no step gives it: a part of the model no test of the allowed steps reaches. */
export function unusedValues({ rules, states }: Pick<ModelSteps, "rules" | "states">): UnusedValues[] {
  const made = states.flatMap(({ allowed }) => allowed);
  const used = (rule: string, variable: string): Set<string> => new Set(made.filter((call) => call.rule === rule).map(({ values }) => spelled(values[variable])));

  return rules.flatMap(({ label, declared }) =>
    Object.entries(declared)
      .map(([variable, values]) => ({ rule: label, variable, values: values.filter((value) => !used(label, variable).has(spelled(value))) }))
      .filter(({ values }) => values.length > 0),
  );
}

const shown = (value: PlainValue): string => (typeof value === "string" ? value : JSON.stringify(value));

export function stepsText(model: ModelSteps): string[] {
  const { rules, operators, facts, steps, neverFired } = model;
  const column = Math.max(...[...rules.map(({ label }) => label), ...operators.map(({ name }) => name), ...neverFired].map((name) => name.length)) + 2;
  const row = (name: string, rest: string): string => `  ${name.padEnd(column)}${rest}`;
  const unreached = [
    ...neverFired.map((label) => row(label, "never fires")),
    ...unusedValues(model).map(({ rule, variable, values }) => row(rule, `${variable} is never ${values.map(shown).join(", ")}`)),
  ];

  return [
    "rules",
    ...rules.map(({ label, offers }) => row(label, Object.keys(offers).join(", "))),
    "operators",
    ...operators.map(({ name, domain, range }) => row(name, `${domain.join(", ")} -> ${range}`)),
    "facts",
    `  ${facts.join(", ")}`,
    ...(unreached.length === 0 ? [] : ["never reached", ...unreached]),
    `steps (${steps.length})`,
    ...steps.map(({ path, told }) => row(path.at(-1)?.rule ?? "", told)),
  ];
}
