import { equationsOf, operatorsOf, rulesOf, statementsOf } from "./declarations.js";
import { finding, type Finding, type MaudeSource } from "./parse-maude.js";

interface Keyed {
  key: string;
  at: { file: string; line: number };
}

const where = ({ file, line }: { file: string; line: number }): string => `${file}:${line}`;

function repeats(rule: string, entries: Keyed[], message: (key: string) => string): Finding[] {
  const first = new Map<string, Keyed>();

  return entries.flatMap((entry) => {
    const earlier = first.get(entry.key);

    if (earlier === undefined) {
      first.set(entry.key, entry);

      return [];
    }

    return [finding(entry.at, rule, `${message(entry.key)}, as at ${where(earlier.at)}`)];
  });
}

const PHRASE = /^(?:say|unsay|act|claim)\(/;
const TAG = /@stmt\s+(\S+)/g;

function tagsOf(source: MaudeSource): Keyed[] {
  return source.lines.flatMap((line) =>
    [...(line.comment ?? "").matchAll(TAG)].map(([, id]) => ({
      key: `${source.file} ${id}`,
      at: { file: source.file, line: line.number },
    })),
  );
}

export function duplicateFindings(sources: MaudeSource[]): Finding[] {
  const statements = statementsOf(sources);
  const equations = equationsOf(statements);

  return [
    ...repeats(
      "duplicate-operator",
      operatorsOf(statements).map(({ statement, name, domain }) => ({
        key: `${statement.module} ${name} : ${domain.join(" ")}`,
        at: statement,
      })),
      (key) => `the operator ${key.split(" ").slice(1).join(" ")} is declared twice`,
    ),
    ...repeats(
      "duplicate-label",
      rulesOf(statements).flatMap(({ statement, label }) => (label === null ? [] : [{ key: label, at: statement }])),
      (key) => `two rules carry the label ${key}`,
    ),
    ...repeats(
      "duplicate-statement",
      statements
        .filter(({ keyword }) => ["eq", "ceq", "rl", "crl"].includes(keyword))
        .map((statement) => ({ key: statement.text, at: statement })),
      () => "the same statement is written twice",
    ),
    ...repeats(
      "duplicate-left-side",
      equations
        .filter(({ conditional, otherwise }) => !conditional && !otherwise)
        .map(({ statement, left }) => ({ key: `${statement.module} ${left}`, at: statement })),
      (key) => `two equations rewrite ${key.split(" ").slice(1).join(" ")}; only one can win`,
    ),
    ...repeats(
      "duplicate-phrase",
      equations
        .filter(({ left, right }) => PHRASE.test(left) && /^"[^"?][^"]*"$/.test(right))
        .map(({ statement, right }) => ({ key: right, at: statement })),
      (key) => `two phrases read ${key}; a reader cannot tell them apart`,
    ),
    ...repeats("duplicate-tag", sources.flatMap(tagsOf), (key) => `the statement ${key.split(" ")[1]} is tagged twice in one file`),
  ];
}
