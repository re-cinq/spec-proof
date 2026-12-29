import { basename, dirname, join, resolve } from "node:path";
import { equationsOf } from "./declarations.js";
import type { Statement } from "./parse-maude.js";

export const KINDS = ["rules", "statements", "words", "worlds"] as const;
export type Kind = (typeof KINDS)[number];

export const ONE: Record<Kind, string> = { rules: "a rule", statements: "a statement", words: "a phrase", worlds: "a starting world" };
export const MANY: Record<Kind, string> = { rules: "rules", statements: "statements", words: "phrases", worlds: "starting worlds" };

export interface FileName {
  folder: string;
  part: string;
  extensions: string[];
}

export const fileNameOf = (file: string): FileName => {
  const [part = "", ...extensions] = basename(file, ".maude").split(".");

  return { folder: dirname(file), part, extensions };
};

export const kindOfFile = ({ extensions }: FileName): Kind | null => {
  const [extension] = extensions;

  return extensions.length === 1 && KINDS.find((kind) => kind === extension) ? (extension as Kind) : null;
};

export const partFile = ({ folder, part }: FileName): string => join(folder, `${part}.maude`);

export const kindFile = ({ folder, part }: FileName, kind: Kind): string => join(folder, `${part}.${kind}.maude`);

export const samePath = (one: string, other: string): boolean => resolve(one) === resolve(other);

const MARKED_BY: Record<Kind, string[]> = {
  rules: [],
  statements: ["holds", "scenario", "promise"],
  words: ["say", "called", "described", "act", "claim"],
  worlds: ["start"],
};

const LOGIC_KEYWORDS = ["sort", "sorts", "subsort", "subsorts"];

export type Belongs = Kind | "logic-declaration";

/** The kind a statement belongs to, when it belongs to one: a helper operator and its equations belong to any file. */
export function belongsTo(statement: Statement): Belongs | null {
  if (statement.keyword === "rl" || statement.keyword === "crl") {
    return "rules";
  }
  if (LOGIC_KEYWORDS.includes(statement.keyword) || (/^ops?$/.test(statement.keyword) && /\[[^\]]*\bctor\b/.test(statement.text))) {
    return "logic-declaration";
  }
  const [equation] = equationsOf([statement]);

  return KINDS.find((kind) => MARKED_BY[kind].some((name) => equation?.left.startsWith(`${name}(`))) ?? null;
}
