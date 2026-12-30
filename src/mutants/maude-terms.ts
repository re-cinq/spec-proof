export interface Token {
  word: string;
  start: number;
  end: number;
}

export interface Conditional {
  ifAt: number;
  condition: string;
}

const TOKEN = /[()[\]{},]|[^\s()[\]{},]+/g;
const CONDITION_ENDS_WITH_ATTRIBUTES = /\]$/;
const NOT_A_BOOLEAN_TERM = [":=", "=>", "=", ":"];

const maskedStrings = (text: string): string => text.replace(/"(?:[^"\\]|\\.)*"/g, (quoted) => "_".repeat(quoted.length));

export const tokensOf = (text: string): Token[] => [...maskedStrings(text).matchAll(TOKEN)].map(({ 0: word, index }) => ({ word, start: index, end: index + word.length }));

/** Each `if ... fi` of the text as the positions of its two tokens, in the order the `if` words come. */
export function ifPairsOf(tokens: Token[]): Array<{ ifAt: number; fiAt: number }> {
  const open: number[] = [];
  const pairs: Array<{ ifAt: number; fiAt: number }> = [];

  tokens.forEach(({ word }, at) => {
    if (word === "if") {
      open.push(at);
    }
    if (word === "fi" && open.length > 0) {
      pairs.push({ ifAt: open.pop() as number, fiAt: at });
    }
  });

  return pairs.sort((first, second) => first.ifAt - second.ifAt);
}

/** The `if` of a conditional equation or rule is the one no `fi` closes. */
export function conditionOf(text: string): Conditional | null {
  const tokens = tokensOf(text);
  const closed = new Set(ifPairsOf(tokens).map(({ ifAt }) => ifAt));
  const ifAt = tokens.findIndex(({ word }, at) => word === "if" && !closed.has(at));
  const token = tokens[ifAt];
  const condition = token === undefined ? "" : text.slice(token.end).replace(/\s*\.$/, "").trim();

  return token === undefined || condition === "" || CONDITION_ENDS_WITH_ATTRIBUTES.test(condition) ? null : { ifAt, condition };
}

/** The parts of a condition that `/\` joins. */
export function conjunctsOf(condition: string): string[] {
  const tokens = tokensOf(condition);
  const cuts = tokens.filter(({ word }) => word === "/\\");
  const edges = [{ start: 0, end: 0 }, ...cuts, { start: condition.length, end: condition.length }];

  return edges.slice(1).map(({ start }, at) => condition.slice(edges[at]?.end ?? 0, start).trim());
}

export const isPlainBoolean = (conjunct: string): boolean => tokensOf(conjunct).every(({ word }) => !NOT_A_BOOLEAN_TERM.includes(word));
