import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import type { Finding } from "../lint/parse-maude.js";
import { checkIndex, indexFile, modelsUnder, writeIndex } from "./index-folder.js";
import { GENERATED_MARKER } from "./index-text.js";

const isGenerated = (file: string): boolean => existsSync(file) && readFileSync(file, "utf8").split("\n")[0] === GENERATED_MARKER;

/** The folders above the model folders of these files that hold an index this tool wrote. */
export const generatedIndexFolders = (files: string[]): string[] =>
  [...new Set(files.map((file) => dirname(dirname(resolve(file)))))].filter((folder) => isGenerated(indexFile(folder)));

export const indexFindings = (files: string[]): Finding[] => generatedIndexFolders(files).flatMap(checkIndex);

export function fixIndexes(files: string[]): string[] {
  const stale = generatedIndexFolders(files).filter((folder) => checkIndex(folder).length > 0 && modelsUnder(folder).length > 0);

  stale.forEach(writeIndex);

  return stale.map(indexFile);
}
