import { readFileSync } from "node:fs";
import { dirname } from "node:path";
import { operatorsOf, statementsOf } from "../lint/declarations.js";
import { parseMaude } from "../lint/parse-maude.js";

export interface WordDeclaration {
  file: string;
  line: number;
  arguments: string[];
  sort: string;
}

export interface CommonWord {
  name: string;
  folders: number;
  declarations: WordDeclaration[];
}

/** Operator names that three or more spec folders declare each for themselves: the first candidates for a shared vocabulary. */
export function commonWords(files: string[], leastFolders: number): CommonWord[] {
  const sources = files.map((file) => parseMaude(file, readFileSync(file, "utf8")));
  const declared = new Map<string, WordDeclaration[]>();

  for (const { name, statement, domain, range } of operatorsOf(statementsOf(sources))) {
    declared.set(name, [...(declared.get(name) ?? []), { file: statement.file, line: statement.line, arguments: domain, sort: range }]);
  }

  return [...declared.entries()]
    .map(([name, declarations]) => ({ name, folders: new Set(declarations.map(({ file }) => dirname(file))).size, declarations }))
    .filter(({ folders }) => folders >= leastFolders)
    .sort((one, other) => other.folders - one.folders || one.name.localeCompare(other.name));
}
