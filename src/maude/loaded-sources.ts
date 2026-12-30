import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { parseMaude, type MaudeSource } from "../lint/parse-maude.js";
import { loadedFile } from "./load-line.js";

/** The file and every file it loads, each once, loaded files first. A file Maude ships (not beside the model) is left out. Each load is shown to beforeReading first, which may refuse it, whether its file exists or not. */
export function loadedSources(entry: string, seen = new Set<string>(), beforeReading: (path: string) => void = () => undefined): MaudeSource[] {
  const path = resolve(entry);

  beforeReading(path);
  if (seen.has(path) || !existsSync(path)) {
    return [];
  }
  seen.add(path);
  const source = parseMaude(path, readFileSync(path, "utf8"));
  const loaded = source.statements
    .flatMap(({ text }) => loadedFile(text) ?? [])
    .flatMap((file) => loadedSources(resolve(dirname(path), file), seen, beforeReading));

  return [...loaded, source];
}
