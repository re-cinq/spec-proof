import type { MaudeSource, Statement } from "./parse-maude.js";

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

/** The operators of range Fact, each name once, where it is declared first. */
export function factsDeclared(statements: Statement[]): Operator[] {
  const declared = operatorsOf(statements).filter(({ range }) => range === "Fact");

  return declared.filter(({ name }, index) => declared.findIndex((fact) => fact.name === name) === index);
}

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
