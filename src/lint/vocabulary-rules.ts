import { operatorsOf, statementsOf } from "./declarations.js";
import { finding, where, withoutStrings, type Finding, type MaudeSource } from "./parse-maude.js";

const STATING_CALL = /\b(holds|scenario|promise|claim|amendedBy|says|shows|hides|answers|answersTo)\s*\(/;
const TAG = /@(spec|stmt|skip)\b/;

export const isVocabularyFile = (file: string): boolean => file.split(/[\\/]/).slice(0, -1).includes("vocabulary");

const refusal = (found: string): string =>
  `the vocabulary states ${found}, and it only names things: declare the sort, fact or helper here, and let a spec state it`;

function statedFindings(source: MaudeSource): Finding[] {
  return source.statements.flatMap((statement) => {
    const isRule = statement.keyword === "rl" || statement.keyword === "crl";
    const isEquation = statement.keyword === "eq" || statement.keyword === "ceq";
    const call = STATING_CALL.exec(withoutStrings(statement.text))?.[1];

    if (isRule) return [finding(statement, "vocabulary-states", refusal(`the rule ${statement.text.split(/\s+/)[1] ?? ""}`.trim()))];

    return isEquation && call !== undefined ? [finding(statement, "vocabulary-states", refusal(`${call}(...)`))] : [];
  });
}

function taggedFindings(source: MaudeSource): Finding[] {
  return source.lines.flatMap((line) => {
    const tag = TAG.exec(line.comment ?? "")?.[0];

    return tag === undefined ? [] : [finding({ file: source.file, line: line.number }, "vocabulary-states", refusal(`the tag ${tag}`))];
  });
}

export const vocabularyStatesFindings = (sources: MaudeSource[]): Finding[] =>
  sources.filter(({ file }) => isVocabularyFile(file)).flatMap((source) => [...statedFindings(source), ...taggedFindings(source)]);

interface Place {
  file: string;
  line: number;
}

const sortsOf = (sources: MaudeSource[]): Array<{ name: string; statement: Place }> =>
  statementsOf(sources)
    .filter(({ keyword }) => keyword === "sort" || keyword === "sorts")
    .flatMap((statement) => (statement.text.replace(/^\s*sorts?\s+/, "").replace(/\s*\.\s*$/, "").match(/\S+/g) ?? []).map((name) => ({ name, statement })));

function privateSortFindings(sources: MaudeSource[]): Finding[] {
  const shared = new Map<string, Place>();

  for (const { name, statement } of sortsOf(sources.filter(({ file }) => isVocabularyFile(file)))) {
    shared.set(name, shared.get(name) ?? statement);
  }

  return sortsOf(sources.filter(({ file }) => !isVocabularyFile(file))).flatMap(({ name, statement }) => {
    const first = shared.get(name);

    return first === undefined
      ? []
      : [finding(statement, "private-word", `the sort ${name} is a word of the shared vocabulary (${where(first)}): use that one, or name a different thing differently`)];
  });
}

export const privateWordFindings = (sources: MaudeSource[]): Finding[] => [...privateOperatorFindings(sources), ...privateSortFindings(sources)];

function privateOperatorFindings(sources: MaudeSource[]): Finding[] {
  const named = new Map<string, { file: string; line: number }>();

  for (const { name, statement } of operatorsOf(statementsOf(sources.filter(({ file }) => isVocabularyFile(file))))) {
    named.set(name, named.get(name) ?? statement);
  }

  return operatorsOf(statementsOf(sources.filter(({ file }) => !isVocabularyFile(file)))).flatMap(({ name, statement }) => {
    const shared = named.get(name);

    return shared === undefined
      ? []
      : [
          finding(
            statement,
            "private-word",
            `${name} is a word of the shared vocabulary (${where(shared)}): use that one, or name a different thing differently`,
          ),
        ];
  });
}
