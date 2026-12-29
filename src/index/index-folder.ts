import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { enforce } from "../enforce.js";
import { finding, type Finding } from "../lint/parse-maude.js";
import { indexText, loadedFolders, type IndexedModel } from "./index-text.js";

export const indexFile = (folder: string): string => join(folder, "all.maude");

export function modelsUnder(folder: string): IndexedModel[] {
  return readdirSync(folder, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(join(folder, entry.name, "check.maude")))
    .map(({ name }) => ({ name, loads: loadedFolders(readFileSync(join(folder, name, "check.maude"), "utf8")) }));
}

export function writeIndex(folder: string): number {
  const models = modelsUnder(folder);

  enforce(models.length > 0, `no model to load: no folder under ${folder} holds a check.maude`);
  writeFileSync(indexFile(folder), indexText(models));

  return models.length;
}

export function checkIndex(folder: string): Finding[] {
  const file = indexFile(folder);
  const current = existsSync(file) ? readFileSync(file, "utf8") : null;

  return current === indexText(modelsUnder(folder))
    ? []
    : [finding({ file, line: 1 }, "stale-index", `the models under this folder changed: run spec-proof index ${folder}`)];
}
