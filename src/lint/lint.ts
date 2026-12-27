import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { runMaude } from "../maude/run-maude.js";
import { duplicateFindings } from "./duplicate-rules.js";
import { formatFindings } from "./format-rules.js";
import { namingFindings } from "./naming-rules.js";
import { ownershipFindings } from "./ownership-rules.js";
import { finding, parseMaude, type Finding, type MaudeSource } from "./parse-maude.js";
import { phraseFindings } from "./phrase-rules.js";
import { placeFindings } from "./place-rules.js";
import { routeFindings } from "./route-rules.js";

export function lintSources(sources: MaudeSource[]): Finding[] {
  return [
    ...sources.flatMap(formatFindings),
    ...sources.flatMap(namingFindings),
    ...duplicateFindings(sources),
    ...phraseFindings(sources),
    ...routeFindings(sources),
    ...placeFindings(sources),
    ...ownershipFindings(sources),
  ];
}

/** What Maude itself says when it loads the models: a warning or an advisory is a mistake it will not stop for. */
export const loadFindings = (entry: string): Finding[] =>
  runMaude(entry, []).complaints.map((complaint) => {
    const [, file, line] = /"([^"]+)", line (\d+)/.exec(complaint) ?? [];

    return finding(file && line ? { file: join(dirname(entry), file), line: Number(line) } : { file: entry, line: 1 }, "maude", complaint);
  });

export function lintFiles(files: string[], entry?: string): Finding[] {
  const sources = files.map((file) => parseMaude(file, readFileSync(file, "utf8")));

  return [...lintSources(sources), ...(entry ? loadFindings(entry) : [])];
}
