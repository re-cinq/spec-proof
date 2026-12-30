import type { Statement } from "../lint/parse-maude.js";
import { conditionOf, conjunctsOf, ifPairsOf, isPlainBoolean, tokensOf } from "./maude-terms.js";

export type MutantKind = "guard-dropped" | "rule-removed" | "branches-swapped" | "condition-negated";

export interface Mutant {
  kind: MutantKind;
  file: string;
  line: number;
  original: string;
  mutated: string;
}

const atTheStatement = (statement: Statement, kind: MutantKind, mutated: string): Mutant => ({
  kind,
  file: statement.file,
  line: statement.line,
  original: statement.text,
  mutated,
});

const isRule = ({ keyword }: Statement): boolean => keyword === "rl" || keyword === "crl";

const isConditional = ({ keyword }: Statement): boolean => keyword === "ceq" || keyword === "crl";

function guardDropped(statement: Statement): Mutant[] {
  const tokens = tokensOf(statement.text);
  const guard = statement.keyword === "crl" ? conditionOf(statement.text) : null;
  const ifToken = tokens[guard?.ifAt ?? -1];

  return ifToken === undefined ? [] : [atTheStatement(statement, "guard-dropped", `${statement.text.slice(1, ifToken.start).trimEnd()} .`)];
}

const ruleRemoved = (statement: Statement): Mutant[] => (isRule(statement) ? [atTheStatement(statement, "rule-removed", "")] : []);

function branchesSwapped(statement: Statement): Mutant[] {
  const tokens = tokensOf(statement.text);

  return ifPairsOf(tokens).flatMap(({ ifAt, fiAt }) => {
    let depth = 0;
    const found: Record<string, number> = {};

    tokens.slice(ifAt + 1, fiAt).forEach(({ word }, offset) => {
      depth += word === "if" ? 1 : word === "fi" ? -1 : 0;
      if (depth === 0 && (word === "then" || word === "else") && found[word] === undefined) {
        found[word] = ifAt + 1 + offset;
      }
    });
    const [ifToken, thenToken, elseToken, fiToken] = [tokens[ifAt], tokens[found.then ?? -1], tokens[found.else ?? -1], tokens[fiAt]];

    if (!ifToken || !thenToken || !elseToken || !fiToken || thenToken.start > elseToken.start) {
      return [];
    }
    const part = (from: number, to: number): string => statement.text.slice(from, to).trim();
    const [test, whenTrue, whenFalse] = [part(ifToken.end, thenToken.start), part(thenToken.end, elseToken.start), part(elseToken.end, fiToken.start)];

    return [atTheStatement(statement, "branches-swapped", `${statement.text.slice(0, ifToken.start)}if ${test} then ${whenFalse} else ${whenTrue} fi${statement.text.slice(fiToken.end)}`)];
  });
}

function conditionNegated(statement: Statement): Mutant[] {
  const guard = isConditional(statement) ? conditionOf(statement.text) : null;
  const ifToken = tokensOf(statement.text)[guard?.ifAt ?? -1];
  const conjuncts = conjunctsOf(guard?.condition ?? "");

  if (guard === null || ifToken === undefined || !conjuncts.every(isPlainBoolean)) {
    return [];
  }
  const negated = conjuncts.length === 1 ? `not (${conjuncts[0]})` : `not (${conjuncts.map((conjunct) => `(${conjunct})`).join(" and ")})`;

  return [atTheStatement(statement, "condition-negated", `${statement.text.slice(0, ifToken.end)} ${negated} .`)];
}

const KINDS = [guardDropped, ruleRemoved, branchesSwapped, conditionNegated];

/** Every one-change variant of the equations and rules among the statements, in file and line order. */
export const mutantsOf = (statements: Statement[]): Mutant[] =>
  statements
    .filter(({ keyword }) => ["eq", "ceq", "rl", "crl"].includes(keyword))
    .flatMap((statement) => KINDS.flatMap((kind) => kind(statement)))
    .sort((first, second) => first.file.localeCompare(second.file) || first.line - second.line);
