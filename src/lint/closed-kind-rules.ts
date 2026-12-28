import { equationsOf, operatorsOf, statementsOf, type Operator } from "./declarations.js";
import { finding, type Finding, type MaudeSource } from "./parse-maude.js";
import { PLAIN_STRING, type SubjectKind, type SubjectRegister } from "./subject-rules.js";
import { isVocabularyFile } from "./vocabulary-rules.js";

const CALLED = /^called\((.+)\)$/;

interface ClosedConstant {
  kind: SubjectKind;
  constant: Operator;
}

function closedConstants(sources: MaudeSource[], register: SubjectRegister): ClosedConstant[] {
  const constants = operatorsOf(statementsOf(sources)).filter(({ domain }) => domain.length === 0);

  return register.kinds.flatMap((kind) =>
    constants.filter(({ range }) => range === kind.sort).map((constant) => ({ kind, constant })),
  );
}

function spokenNames(sources: MaudeSource[]): Map<string, string> {
  const names = new Map<string, string>();

  for (const { left, right, conditional } of equationsOf(statementsOf(sources))) {
    const term = CALLED.exec(left)?.[1];
    const spoken = PLAIN_STRING.exec(right)?.[1];

    if (term !== undefined && spoken !== undefined && !conditional) names.set(term, spoken);
  }

  return names;
}

export function unregisteredNameFindings(sources: MaudeSource[], register: SubjectRegister | undefined): Finding[] {
  if (register === undefined) return [];
  const spoken = spokenNames(sources);

  return closedConstants(sources, register).flatMap(({ kind, constant }) => {
    const name = spoken.get(constant.name);

    if (name === undefined) {
      return [
        finding(
          constant.statement,
          "unregistered-name",
          `${constant.name} is of the closed kind ${kind.kind} and has no called(${constant.name}) = "<name>" equation, so it cannot be checked against the register (${register.file})`,
        ),
      ];
    }

    return kind.names.includes(name)
      ? []
      : [finding(constant.statement, "unregistered-name", `${constant.name}, called "${name}", is not in the register of ${kind.kind} (${register.file})`)];
  });
}

export function privateNameFindings(sources: MaudeSource[], register: SubjectRegister | undefined): Finding[] {
  if (register === undefined) return [];
  const specs = sources.filter(({ file }) => !isVocabularyFile(file));

  return closedConstants(specs, register).map(({ kind, constant }) =>
    finding(
      constant.statement,
      "private-name",
      `${constant.name} is one of the ${kind.kind}, a closed kind (${register.file}): declare it once in the shared vocabulary, so every spec uses the same word`,
    ),
  );
}
