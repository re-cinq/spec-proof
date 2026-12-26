import { readFileSync } from "node:fs";
import { runMaude } from "../maude/run-maude.js";
import { duplicateFindings } from "./duplicate-rules.js";
import { formatFindings } from "./format-rules.js";
import { namingFindings } from "./naming-rules.js";
import { finding, parseMaude, type Finding, type MaudeSource } from "./parse-maude.js";
import { phraseFindings } from "./phrase-rules.js";

export function lintSources(sources: MaudeSource[]): Finding[] {
  return [
    ...sources.flatMap(formatFindings),
    ...sources.flatMap(namingFindings),
    ...duplicateFindings(sources),
    ...phraseFindings(sources),
  ];
}

/** What Maude itself says when it loads the models: a warning or an advisory is a mistake it will not stop for. */
export const loadFindings = (entry: string): Finding[] =>
  runMaude(entry, []).complaints.map((complaint) => finding({ file: entry, line: 1 }, "maude", complaint));

export function lintFiles(files: string[], entry?: string): Finding[] {
  const sources = files.map((file) => parseMaude(file, readFileSync(file, "utf8")));

  return [...lintSources(sources), ...(entry ? loadFindings(entry) : [])];
}
