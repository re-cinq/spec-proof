import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { parseMaude, type MaudeSource } from "../lint/parse-maude.js";

const LOAD = /^load\s+(\S+)$/;

/** The file and every file it loads, each once, loaded files first. A file Maude ships (not beside the model) is left out. */
export function loadedSources(entry: string, seen = new Set<string>()): MaudeSource[] {
  const path = resolve(entry);

  if (seen.has(path) || !existsSync(path)) {
    return [];
  }
  seen.add(path);
  const source = parseMaude(path, readFileSync(path, "utf8"));
  const loaded = source.statements
    .flatMap(({ text }) => LOAD.exec(text)?.[1] ?? [])
    .flatMap((file) => loadedSources(resolve(dirname(path), file), seen));

  return [...loaded, source];
}
