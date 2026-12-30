import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join, posix } from "node:path";
import { enforce } from "../enforce.js";
import { finding, parseMaude, type Finding } from "../lint/parse-maude.js";
import { fileNameOf, kindOfFile } from "../lint/file-kind.js";
import { exportsText, indexText, loadedFolders, orderOf, type IndexedModel } from "./index-text.js";

export const indexFile = (folder: string): string => join(folder, "all.maude");

export function modelsUnder(folder: string): IndexedModel[] {
  return readdirSync(folder, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(join(folder, entry.name, "check.maude")))
    .map(({ name }) => ({ name, loads: loadedFolders(readFileSync(join(folder, name, "check.maude"), "utf8")) }));
}

export const exportsFile = (folder: string): string => join(folder, "exports.maude");

const LOAD = /^load\s+(\S+)$/;

/** What the check files load from this folder, each file once and a model after those it loads: not a world, and not a copy of another project's models. */
export function sharedFiles(folder: string): string[] {
  const loads = orderOf(modelsUnder(folder)).flatMap((name) => {
    const check = join(folder, name, "check.maude");

    return parseMaude(check, readFileSync(check, "utf8"))
      .statements.flatMap(({ text }) => LOAD.exec(text)?.[1] ?? [])
      .map((load) => posix.normalize(`${name}/${load}`));
  });

  return [...new Set(loads)].filter(
    (file) =>
      !file.startsWith("../") &&
      !file.startsWith("imports/") &&
      basename(file) !== "check.maude" &&
      kindOfFile(fileNameOf(file)) !== "worlds" &&
      existsSync(join(folder, file)),
  );
}

export function writeIndex(folder: string): number {
  const models = modelsUnder(folder);

  enforce(models.length > 0, `no model to load: no folder under ${folder} holds a check.maude`);
  writeFileSync(indexFile(folder), indexText(models));
  writeFileSync(exportsFile(folder), exportsText(sharedFiles(folder)));

  return models.length;
}

export function checkIndex(folder: string): Finding[] {
  const written = [
    { file: indexFile(folder), text: indexText(modelsUnder(folder)) },
    { file: exportsFile(folder), text: exportsText(sharedFiles(folder)) },
  ];

  return written
    .filter(({ file, text }) => !existsSync(file) || readFileSync(file, "utf8") !== text)
    .map(({ file }) => finding({ file, line: 1 }, "stale-index", `the models under this folder changed: run spec-proof index ${folder}`));
}
