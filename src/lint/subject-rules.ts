import { existsSync, readFileSync } from "node:fs";
import { dirname, join, sep } from "node:path";
import { enforce } from "../enforce.js";
import { statementsOf } from "./declarations.js";
import { finding, type Finding, type MaudeSource } from "./parse-maude.js";
import { isVocabularyFile } from "./vocabulary-rules.js";

export interface SubjectKind {
  kind: string;
  pattern?: RegExp;
  sort?: string;
  names: string[];
}

export interface SubjectRegister {
  file: string;
  kinds: SubjectKind[];
}

const SAYINGS: Record<string, number> = {
  says: 1,
  shows: 1,
  hides: 1,
  answers: 1,
  answersTo: 2,
};
const SAYING_CALL = /\b(says|shows|hides|answersTo|answers)\s*\(/g;
export const PLAIN_STRING = /^"((?:[^"\\]|\\.)*)"$/;

export function loadRegister(file: string): SubjectRegister {
  const parsed: unknown = (() => {
    try {
      return JSON.parse(readFileSync(file, "utf8"));
    } catch {
      return undefined;
    }
  })();

  enforce(
    parsed !== null && typeof parsed === "object" && !Array.isArray(parsed),
    `${file} is not JSON of the form { "<kind>": { "pattern": "...", "names": [...] } }`,
  );

  return {
    file,
    kinds: Object.entries(parsed as Record<string, unknown>).map(([kind, entry]) => kindOf(file, kind, entry)),
  };
}

const sameKind = (one: SubjectKind, other: SubjectKind): boolean => one.pattern?.source === other.pattern?.source && one.sort === other.sort;

/** One register out of a project's own and those of the models it imports: a kind has the names of all of them. */
export function joinRegisters(registers: SubjectRegister[]): SubjectRegister | undefined {
  const [own, ...others] = registers;

  return others.reduce<SubjectRegister | undefined>(
    (joined, { file, kinds }) =>
      joined && {
        file: joined.file,
        kinds: [
          ...joined.kinds.map((kind) => {
            const other = kinds.find((candidate) => candidate.kind === kind.kind);

            enforce(!other || sameKind(kind, other), `${joined.file} and ${file} disagree on the pattern or the sort of ${kind.kind}`);

            return other ? { ...kind, names: [...new Set([...kind.names, ...other.names])] } : kind;
          }),
          ...kinds.filter((kind) => !joined.kinds.some((known) => known.kind === kind.kind)),
        ],
      },
    own,
  );
}

function kindOf(file: string, kind: string, entry: unknown): SubjectKind {
  const { pattern, sort, names } = (entry ?? {}) as { pattern?: unknown; sort?: unknown; names?: unknown };

  enforce(pattern !== undefined || sort !== undefined, `${file}: the kind ${kind} needs a "pattern", a "sort", or both`);
  enforce(pattern === undefined || typeof pattern === "string", `${file}: the kind ${kind} needs a "pattern", a regular expression in a string`);
  enforce(sort === undefined || typeof sort === "string", `${file}: the kind ${kind} needs a "sort", the name of a sort in a string`);
  enforce(
    Array.isArray(names) && names.every((name) => typeof name === "string"),
    `${file}: the kind ${kind} needs "names", a list of strings`,
  );
  const expression = pattern === undefined ? undefined : patternOf(pattern as string);

  enforce(pattern === undefined || expression !== undefined, `${file}: the pattern of ${kind} is not a regular expression: ${pattern}`);

  return { kind, pattern: expression, sort: sort as string | undefined, names: names as string[] };
}

function patternOf(pattern: string): RegExp | undefined {
  try {
    return new RegExp(pattern);
  } catch {
    return undefined;
  }
}

export function registerBesideVocabulary(files: string[]): string | undefined {
  return files
    .filter(isVocabularyFile)
    .map((file) => {
      const parts = dirname(file).split(/[\\/]/);

      return parts.slice(0, parts.lastIndexOf("vocabulary") + 1).join(sep) + `${sep}subjects.json`;
    })
    .find((candidate) => existsSync(candidate));
}

function argumentsOf(text: string, open: number): string[] {
  const parts: string[] = [];
  let depth = 0;
  let inString = false;
  let start = open + 1;

  for (let index = open + 1; index < text.length; index += 1) {
    const char = text[index];

    if (char === '"' && text[index - 1] !== "\\") inString = !inString;
    if (inString) continue;
    if (char === "(") depth += 1;
    if (char === ")" && depth > 0) depth -= 1;
    else if (char === ")") return [...parts, text.slice(start, index).trim()];
    if (char === "," && depth === 0) {
      parts.push(text.slice(start, index).trim());
      start = index + 1;
    }
  }

  return parts;
}

const withoutPrefix = (text: string): string => text.replace(/^(?:request|screen) /, "").replace(/ as \S+$/, "");

function subjectsOf(text: string): string[] {
  return [...text.matchAll(SAYING_CALL)].flatMap((call) => {
    const name = call[1] ?? "";
    const literal = PLAIN_STRING.exec(argumentsOf(text, (call.index ?? 0) + call[0].length - 1)[SAYINGS[name] ?? 1] ?? "")?.[1];

    if (literal === undefined) return [];

    return [literal, ...(name === "says" ? [withoutPrefix(literal)] : [])].map((subject) => subject.split("?")[0] ?? "");
  });
}

const shape = (name: string): string =>
  name
    .replace(/\{[^{}]*\}/g, "{}")
    .replace(/\/:[A-Za-z_][\w-]*/g, "/{}")
    .replace(/(.)\/$/, "$1");

function spelling({ names }: SubjectKind, subject: string): string {
  const same = names.filter((name) => shape(name) === shape(subject));

  if (same.length === 1) return `: the register spells it ${same[0]}`;
  const [opening, ...others] = names.filter((name) => subject.startsWith(`${name} `)).sort((one, other) => other.length - one.length);

  return opening !== undefined && others.every((other) => other.length < opening.length)
    ? `: the register has ${opening}; say what follows it in the property, so every spec names the subject alike`
    : "";
}

export function subjectFindings(sources: MaudeSource[], register: SubjectRegister | undefined): Finding[] {
  if (register === undefined) return [];

  return statementsOf(sources).flatMap((statement) => {
    const judged = new Set<string>();

    return subjectsOf(statement.text).flatMap((subject) => {
      const kind = register.kinds.find(({ pattern }) => pattern?.test(subject));

      if (kind === undefined || kind.names.includes(subject) || judged.has(subject)) return [];
      judged.add(subject);

      return [
        finding(
          statement,
          "unregistered-subject",
          `${subject} is not in the register of ${kind.kind} (${register.file})${spelling(kind, subject)}`,
        ),
      ];
    });
  });
}
