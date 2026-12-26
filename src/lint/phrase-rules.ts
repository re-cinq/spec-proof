import { equationsOf, isWord, operatorsOf, rulesOf, statementsOf } from "./declarations.js";
import { finding, type Finding, type MaudeSource } from "./parse-maude.js";

const HOLDS = /^holds\("([^"]+)",\s*(.+)\)$/;

/** What a story needs from the models: a phrase for every fact, rule and statement, and a rule that answers in every state. */
export function phraseFindings(sources: MaudeSource[]): Finding[] {
  const statements = statementsOf(sources);
  const lefts = equationsOf(statements).map(({ left }) => left);
  const invariants = equationsOf(statements).flatMap(({ statement, left }) => {
    const [, name, state] = HOLDS.exec(left) ?? [];

    return name && state ? [{ statement, name, total: /^[A-Z][A-Z0-9']*$/.test(state) }] : [];
  });
  const firstOf = new Map(invariants.toReversed().map((invariant) => [invariant.name, invariant.statement]));

  return [
    ...operatorsOf(statements)
      .filter(({ name, range, attributes }) => range === "Fact" && attributes.includes("ctor") && isWord(name))
      .filter(({ name }) => !lefts.some((left) => left.startsWith(`say(${name}(`) || left === `say(${name})`))
      .map(({ statement, name }) => finding(statement, "fact-phrase", `the fact ${name} has no say(...) phrase`)),
    ...rulesOf(statements)
      .filter(({ label }) => label !== null && !lefts.includes(`act('${label})`))
      .map(({ statement, label }) => finding(statement, "rule-phrase", `the rule ${label} has no act('${label}) phrase`)),
    ...[...firstOf]
      .filter(([name]) => !lefts.includes(`claim("${name}")`))
      .map(([name, statement]) => finding(statement, "statement-phrase", `the statement ${name} has no claim("${name}") phrase`)),
    ...[...firstOf]
      .filter(([name]) => !invariants.some((invariant) => invariant.name === name && invariant.total))
      .map(([name, statement]) =>
        finding(statement, "holds-everywhere", `holds("${name}", ...) answers only for some states; add an equation for any soup`),
      ),
  ];
}
