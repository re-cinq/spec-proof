import { enforce } from "../enforce.js";
import { parameterWithoutValue } from "./messages.js";
import { primesAsWords } from "./model-names.js";
import type { PlainValue } from "./plain-value.js";

export type AnyFunction = (...args: never[]) => unknown;

export type Parameters = { names: string[] } | { unreadable: string };

const BARE_PARAMETER = /^(?:async\s+)?([\w$]+)\s*=>/;

const LIST_OPENINGS = [/^(?:async\s+)?function\b\s*\*?\s*[\w$]*\s*\(/, /^(?:async\s*)?\(/, /^(?:async\s+)?\*?\s*(?:[\w$]+|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')\s*\(/];

const TOKEN = /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|[\s\S]/g;

const STRING_OR_COMMENT = /("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g;

/** Splits at the commas that no bracket or string encloses, up to the parenthesis that closes the list. */
function splitList(afterOpening: string): string[] {
  const parameters = [""];
  let depth = 0;

  for (const [token] of afterOpening.matchAll(TOKEN)) {
    depth += Number("([{".includes(token)) - Number(")]}".includes(token));
    if (depth < 0) {
      break;
    }
    if (token === "," && depth === 0) {
      parameters.push("");
    } else {
      parameters[parameters.length - 1] += token;
    }
  }

  return parameters.map((parameter) => parameter.trim()).filter(Boolean);
}

function parameterList(source: string): string[] | undefined {
  const bare = BARE_PARAMETER.exec(source)?.[1];
  const opening = LIST_OPENINGS.map((shape) => shape.exec(source)?.[0]).find(Boolean);

  if (bare !== undefined) {
    return [bare];
  }

  return opening === undefined ? undefined : splitList(source.slice(opening.length));
}

const UNREADABLE: Array<[RegExp, string]> = [
  [/^[{[]/, "is destructured"],
  [/^\.\.\./, "is a rest parameter"],
  [/=/, "has a default value"],
];

const ordinal = (position: number): string => ["first", "second", "third", "fourth", "fifth"][position] ?? `${position + 1}th`;

/** The names of a function's parameters, read from its source text, which is the only place JavaScript keeps them. */
export function parametersOf(given: AnyFunction): Parameters {
  const source = Function.prototype.toString.call(given).replace(STRING_OR_COMMENT, "$1");

  if (source.includes("[native code]")) {
    return { unreadable: "it is a bound or a built-in function" };
  }
  const names = parameterList(source);

  if (!names) {
    return { unreadable: "its source does not start with a parameter list" };
  }
  const hard = names.flatMap((name, position) => UNREADABLE.filter(([shape]) => shape.test(name)).map(([, why]) => `the ${ordinal(position)} one ${why}`));

  return hard[0] === undefined ? { names } : { unreadable: hard[0] };
}

const plain = (name: string): string => primesAsWords(name).toLowerCase().replace(/[_-]/g, "");

/** Every offered name a parameter could stand for: the same letters whatever the case, and for a list also its plural. An exact name leaves no other. */
export function candidatesFor(parameter: string, offered: string[], plural: boolean): string[] {
  const wanted = plain(parameter);
  const alike = offered.filter((name) => plain(name) === wanted);
  const plurals = offered.filter((name) => plural && `${plain(name)}s` === wanted);

  if (offered.includes(parameter)) {
    return [parameter];
  }

  return alike.length > 0 ? alike : plurals;
}

/** The offered name a parameter stands for, when only one does. */
export function offeredFor(parameter: string, offered: string[], plural: boolean): string | undefined {
  const [only, ...competing] = candidatesFor(parameter, offered, plural);

  return competing.length === 0 ? only : undefined;
}

export interface Matched {
  args: PlainValue[];
  unmatched: string[];
}

export function matchByName(names: string[], offered: Record<string, PlainValue>, plural: boolean): Matched {
  const found = names.map((name) => offeredFor(name, Object.keys(offered), plural));

  return {
    args: found.flatMap((name) => (name === undefined ? [] : [offered[name] as PlainValue])),
    unmatched: names.filter((_, position) => found[position] === undefined),
  };
}

/** The arguments to call a function with: one for every parameter, or none at all. */
export function callArguments(name: string, parameters: string[], offered: Record<string, PlainValue>, plural: boolean): PlainValue[] {
  const { args, unmatched } = matchByName(parameters, offered, plural);

  enforce(unmatched.length === 0, parameterWithoutValue(name, unmatched[0] ?? "", Object.keys(offered)));

  return args;
}
