import { sep } from "node:path";
import { offeredFor } from "./parameter-names.js";
import { parameterName, primesAsWords } from "./model-names.js";
import { SOUP_SORTS, type PlainState, type PlainValue } from "./plain-value.js";
import type { ModelSteps, OperatorOfModel, RuleOfModel } from "./steps-of.js";

const RESERVED = new Set(
  "arguments await break case catch class const continue debugger default delete do else enum eval export extends false finally for function if implements import in instanceof interface let new null package private protected public return static super switch this throw true try typeof var void while with yield".split(
    " ",
  ),
);

/** A leading underscore keeps a reserved word legal, and testModel ignores underscores when it matches names. */
const identifier = (name: string): string => {
  const legal = primesAsWords(name).replace(/-/g, "_").replace(/[^\w$]/g, "");

  return RESERVED.has(legal) || /^\d/.test(legal) ? `_${legal}` : legal;
};

const typeOf = (value: PlainValue): string => (["string", "number", "boolean"].includes(typeof value) ? typeof value : "unknown");

const entry = (key: string, parameters: string[]): string => `    ${key}: (${parameters.join(", ")}) => notWrittenYet(),`;

const ruleEntry = ({ label, offers }: RuleOfModel): string =>
  entry(
    JSON.stringify(label),
    Object.entries(offers).map(([variable, value]) => `${identifier(parameterName(variable))}: ${typeOf(value)}`),
  );

const listType = (values: PlainValue[]): string => {
  const types = new Set(values.map(typeOf));

  return `${types.size === 1 ? [...types][0] : "unknown"}[]`;
};

function startEntry(starts: ModelSteps["starts"]): string {
  const facts = new Map<string, PlainState[string]>();

  starts
    .flatMap(({ state }) => Object.entries(state))
    .forEach(([fact, values]) => facts.set(fact, [...(facts.get(fact) ?? []), ...values]));

  const names = [...facts.keys()];
  const plural = (fact: string): string => identifier(`${fact}s`);
  /** The plural reads best, unless testModel would take it for another fact. */
  const parameterFor = (fact: string): string => [plural(fact), identifier(fact)].find((parameter) => offeredFor(parameter, names, true) === fact) ?? plural(fact);

  return entry(
    "start",
    [...facts].map(([fact, values]) => `${parameterFor(fact)}: ${listType(values)}`),
  );
}

const propertyKey = (name: string): string => (/^[A-Za-z_$][\w$]*$/.test(name) ? name : JSON.stringify(name));

const SORT_TYPES: Record<string, string> = { Bool: "boolean", Nat: "number", NzNat: "number", Int: "number", NzInt: "number", Float: "number" };

function operatorEntry({ name, domain }: OperatorOfModel): string {
  const names = domain.map((sort) => (SOUP_SORTS.includes(sort) ? "state" : identifier(sort.toLowerCase())));
  const parameters = domain.map((sort, position) => {
    const own = names[position] ?? "";
    const number = names.filter((other) => other === own).length > 1 ? `${names.slice(0, position + 1).filter((other) => other === own).length}` : "";
    const type = SOUP_SORTS.includes(sort) ? "Record<string, unknown[]>" : (SORT_TYPES[sort] ?? "string");

    return `${own}${number}: ${type}`;
  });

  return entry(propertyKey(name), parameters);
}

const call = (located: string, table: string[], reader: string[]): string => ["testModel(", `  ${located},`, "  {", ...table, "  },", ...reader, ");"].join("\n");

/** The path is read as a URL, where an unencoded "#", "?" or "%" would cut or change it, and where folders are parted by "/" on every system. */
export const urlPath = (path: string, separator: string = sep): string => path.split(separator).map(encodeURIComponent).join("/");

export function testFileText({ module, rules, starts, facts }: ModelSteps, checkFilePath: string, listableOperators: OperatorOfModel[]): string {
  const located = `{ checkFile: new URL(${JSON.stringify(urlPath(checkFilePath))}, import.meta.url), module: ${JSON.stringify(module)} }`;

  const reader = ["  () => ({", ...facts.map((fact) => `    ${propertyKey(fact)}: notWrittenYet(),`), "  }),"];
  const calls = [
    call(located, [startEntry(starts), ...rules.map(ruleEntry)], reader),
    ...(listableOperators.length === 0 ? [] : [call(located, listableOperators.map(operatorEntry), [])]),
  ];

  return ['import { notWrittenYet, testModel } from "@re-cinq/spec-proof/vitest";', ...calls].join("\n\n");
}
