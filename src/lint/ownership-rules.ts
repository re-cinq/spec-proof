import { equationsOf, operatorsOf, statementsOf } from "./declarations.js";
import { finding, where, type Finding, type MaudeSource, type Statement } from "./parse-maude.js";

const SPEC_TAG = /^\*\*\* @spec (\S+) /;
const STATED = /\b(?:holds|scenario|promise|claim|shows|hides|answers|answersTo|says)\("([a-z0-9-]+):([^"]+)"/g;
const GROWS = /^rl\s+\[([^\]]+)\]\s+:\s+\{\s*(.+?)\s*\}\s+=>\s+\{\s*(.+?)\s*\}\s+\.$/;

const specOf = (source: MaudeSource): string | null =>
  source.lines.flatMap((line) => SPEC_TAG.exec(line.comment ?? "")?.[1] ?? [])[0] ?? null;

/** A model states its own spec: an equation or a saying under another spec's statement name changes what that spec says. */
function foreignFindings(source: MaudeSource): Finding[] {
  const own = specOf(source);

  if (own === null) return [];

  return source.statements.flatMap((statement) =>
    [...statement.text.matchAll(STATED)]
      .filter(([, spec]) => spec !== own)
      .map(([, spec, id]) =>
        finding(
          statement,
          "foreign-statement",
          `${spec}:${id} belongs to the spec ${spec}, this file states ${own}: state it under a statement of ${own}, and declare amendedBy if it changes the older one`,
        ),
      ),
  );
}

/** Maude merges two operators of one name and one domain when both modules are loaded, whatever their authors meant. */
function sharedNameFindings(statements: Statement[]): Finding[] {
  const first = new Map<string, Statement>();

  return operatorsOf(statements).flatMap(({ statement, name, domain }) => {
    const key = `${name} : ${domain.join(" ")}`;
    const earlier = first.get(key);

    if (earlier === undefined) {
      first.set(key, statement);

      return [];
    }

    return earlier.module === statement.module
      ? []
      : [
          finding(
            statement,
            "shared-operator-name",
            `the operator ${key} is also declared in ${earlier.module} at ${where(earlier)}; loaded together they are one operator: rename this one, or include that module and drop the declaration`,
          ),
        ];
  });
}

const collapses = (statements: Statement[], added: string): boolean => {
  const head = added.trim().split("(")[0] ?? "";

  return equationsOf(statements).some(({ left }) => left.split(/\s+/).filter((word) => word.startsWith(`${head}(`) || word === head).length >= 2);
};

/** A rule with no condition whose result still holds everything it needed fires again on that result, without end. */
function growingFindings(statements: Statement[]): Finding[] {
  return statements.flatMap((statement) => {
    const [, label = "", left = "", right = ""] = GROWS.exec(statement.text) ?? [];
    const beside = right.startsWith(`${left} `) || right.endsWith(` ${left}`);
    const added = right.replace(left, "");

    return left !== "" && beside && !collapses(statements, added)
      ? [
          finding(
            statement,
            "rule-grows",
            `the rule ${label} keeps all it needs and adds ${added.trim()}, so it fires again on its own result without end: give it a condition (crl ... if not has(...)) or take something away`,
          ),
        ]
      : [];
  });
}

export function ownershipFindings(sources: MaudeSource[]): Finding[] {
  const statements = statementsOf(sources);

  return [...sources.flatMap(foreignFindings), ...sharedNameFindings(statements), ...growingFindings(statements)];
}
