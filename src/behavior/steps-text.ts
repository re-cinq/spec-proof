import type { ModelSteps } from "./steps-of.js";

export function stepsText({ rules, operators, facts, steps }: ModelSteps): string[] {
  const column = Math.max(...[...rules.map(({ label }) => label), ...operators.map(({ name }) => name)].map((name) => name.length)) + 2;
  const row = (name: string, rest: string): string => `  ${name.padEnd(column)}${rest}`;

  return [
    "rules",
    ...rules.map(({ label, offers }) => row(label, Object.keys(offers).join(", "))),
    "operators",
    ...operators.map(({ name, domain, range }) => row(name, `${domain.join(", ")} -> ${range}`)),
    "facts",
    `  ${facts.join(", ")}`,
    `steps (${steps.length})`,
    ...steps.map(({ path, told }) => row(path.at(-1)?.rule ?? "", told)),
  ];
}
