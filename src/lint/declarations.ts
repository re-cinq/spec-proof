import { withoutStrings, type MaudeSource, type Statement } from "./parse-maude.js";

export interface Operator {
  statement: Statement;
  name: string;
  domain: string[];
  range: string;
  attributes: string;
}

export interface Variable {
  statement: Statement;
  name: string;
}

export interface Equation {
  statement: Statement;
  left: string;
  right: string;
  conditional: boolean;
  otherwise: boolean;
}

const OPERATOR = /^ops?\s+(.+?)\s+:\s+(.*?)\s*->\s*(\S+)\s*(\[.*\])?\s*\.$/;
const VARIABLES = /^vars?\s+(.+?)\s+:\s+\S+\s+\.$/;
const EQUATION = /^(c?eq)\s+(.+?)\s+=\s+(.+?)\s+\.$/;
const RULE = /^c?rl\s+(?:\[([^\]]*)\]\s+:)?/;

export const statementsOf = (sources: MaudeSource[]): Statement[] => sources.flatMap((source) => source.statements);

export function operatorsOf(statements: Statement[]): Operator[] {
  return statements.flatMap((statement) => {
    const [, names, domain, range, attributes] = OPERATOR.exec(statement.text) ?? [];

    return (names ?? "")
      .split(/\s+/)
      .filter(Boolean)
      .map((name) => ({
        statement,
        name,
        domain: (domain ?? "").split(/\s+/).filter(Boolean),
        range: range ?? "",
        attributes: attributes ?? "",
      }));
  });
}

const SUBSORTS = /^subsorts?\s+(.+?)\s+\.$/;

/** Each pair of a sort and one declared right above it: `subsorts A B < C < D .` gives A C, B C and C D. */
function sortPairs({ text }: Statement): Array<[string, string]> {
  const levels = (SUBSORTS.exec(text)?.[1] ?? "").split("<").map((level) => level.trim().split(/\s+/));

  return levels.slice(1).flatMap((above, position) => (levels[position] ?? []).flatMap((sort) => above.map((one): [string, string] => [sort, one])));
}

/** Fact and every sort declared below it, directly or through other sorts. */
export function factSorts(statements: Statement[]): Set<string> {
  const pairs = statements.flatMap(sortPairs);
  const facts = new Set(["Fact"]);

  facts.forEach((sort) => pairs.filter(([, above]) => above === sort).forEach(([below]) => facts.add(below)));

  return facts;
}

/** The name a fact has in a state: the constant `Arrival.came` loses what stands before its last dot. */
export const factName = ({ name, domain }: Pick<Operator, "name" | "domain">): string => (domain.length === 0 ? name.slice(name.lastIndexOf(".") + 1) : name);

/** The operators of range Fact and the constructors of the sorts below it, each name once, where it is declared first. */
export function factsDeclared(statements: Statement[], sorts: Set<string>): Operator[] {
  const declared = operatorsOf(statements).filter(({ range, attributes }) => range === "Fact" || (sorts.has(range) && /\bctor\b/.test(attributes)));

  return declared.filter((fact, index) => declared.findIndex((other) => factName(other) === factName(fact)) === index);
}

const AFTER_COLON = /:\s*([^\s:()[\]]+)/g;

/** Every sort a membership may put terms into: whatever stands after a colon, since Maude takes `mb receipt(COUNT): Fact` too. */
export const memberSortsOf = ({ keyword, text }: Statement): string[] =>
  keyword === "mb" || keyword === "cmb" ? [...text.matchAll(AFTER_COLON)].map(([, sort = ""]) => sort.replace(/\.$/, "")) : [];

const NEXT_STATEMENT =
  /(?:^|[\s\])}"])\.\s+(?:including|inc|protecting|pr|extending|ex|sorts?|subsorts?|ops?|vars?|c?mb|c?eq|c?rl|endf?m)(?:\s|\[|$)/;

/** Statements are read line by line, so of two on one line only the first is read. */
export const holdsTwoStatements = ({ text }: Statement): boolean => NEXT_STATEMENT.test(withoutStrings(text));

export function variablesOf(statements: Statement[]): Variable[] {
  return statements.flatMap((statement) =>
    (VARIABLES.exec(statement.text)?.[1] ?? "")
      .split(/\s+/)
      .filter(Boolean)
      .map((name) => ({ statement, name })),
  );
}

export function equationsOf(statements: Statement[]): Equation[] {
  return statements.flatMap((statement) => {
    const [, keyword, left, right] = EQUATION.exec(statement.text) ?? [];

    return keyword && left && right
      ? [{ statement, left, right, conditional: keyword === "ceq", otherwise: /\[[^\]]*owise[^\]]*\]$/.test(right) }]
      : [];
  });
}

export const rulesOf = (statements: Statement[]): Array<{ statement: Statement; label: string | null }> =>
  statements
    .filter(({ keyword }) => keyword === "rl" || keyword === "crl")
    .map((statement) => ({ statement, label: RULE.exec(statement.text)?.[1] ?? null }));

export const isWord = (name: string): boolean => /^[A-Za-z][A-Za-z0-9]*'*$/.test(name);
