import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve, sep } from "node:path";
import { inKernel } from "../behavior/steps-of.js";
import { importsFolder, projectRoot } from "../imports/import-config.js";
import { loadedSources } from "../maude/loaded-sources.js";
import { applyMutant } from "./apply-mutant.js";
import type { Mutant } from "./mutations.js";

export interface ModelFiles {
  /** the files of the model itself: what the check file loads, without the kernel and without what the project imports */
  own: string[];
  /** the files of other repositories the model loads, which a copy holds unchanged */
  imported: string[];
  /** the kernel files the model loads by a path of its own, which a copy must hold at the same place */
  kernel: string[];
  /** the folder that holds every one of them */
  root: string;
}

export interface ModelCopy {
  root: string;
  checkFile: string;
  remove: () => void;
}

const SKIPPED_FOLDERS = ["node_modules", ".git"];

function commonFolder(files: string[]): string {
  const folders = files.map((file) => dirname(file).split(sep));
  const first = folders[0] ?? [];
  const differsAt = first.findIndex((name, at) => !folders.every((folder) => folder[at] === name));

  return first.slice(0, differsAt < 0 ? first.length : differsAt).join(sep) || sep;
}

const foldersAbove = (file: string): string[] => (dirname(file) === file ? [] : [dirname(file), ...foldersAbove(dirname(file))]);

/** Tells an imported file by the folder itself, not by how its path is spelled: a link or another casing of the path still leads into the imports. */
function importedBy(checkFile: string): (file: string) => boolean {
  const root = projectRoot(dirname(resolve(checkFile)));
  const imports = root === undefined || !existsSync(importsFolder(root)) ? undefined : statSync(importsFolder(root));

  return (file) =>
    imports !== undefined &&
    foldersAbove(realpathSync.native(file))
      .map((folder) => statSync(folder))
      .some(({ dev, ino }) => dev === imports.dev && ino === imports.ino);
}

export function modelFiles(checkFile: string): ModelFiles {
  const loaded = loadedSources(checkFile).map(({ file }) => file);
  const isImported = importedBy(checkFile);

  return {
    own: loaded.filter((file) => !inKernel(file) && !isImported(file)),
    imported: loaded.filter(isImported),
    kernel: loaded.filter(inKernel),
    root: commonFolder(loaded),
  };
}

const maudeFilesUnder = (folder: string): string[] =>
  readdirSync(folder, { withFileTypes: true })
    .filter(({ name }) => !SKIPPED_FOLDERS.includes(name))
    .flatMap((entry) => (entry.isDirectory() ? maudeFilesUnder(join(folder, entry.name)) : entry.name.endsWith(".maude") && existsSync(join(folder, entry.name)) ? [join(folder, entry.name)] : []));

/** The model in a folder of its own, with the one file of the mutant changed. */
export function copyWithMutant(checkFile: string, files: ModelFiles, mutant: Mutant): ModelCopy {
  const root = mkdtempSync(join(tmpdir(), "spec-proof-mutant-"));
  const modelRoot = commonFolder([...files.own, ...files.imported]);
  const copied = [...maudeFilesUnder(modelRoot), ...files.own, ...files.imported, ...files.kernel];

  copied.forEach((file) => {
    const target = join(root, relative(files.root, file));

    if (existsSync(target)) {
      return;
    }
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, readFileSync(file));
  });
  writeFileSync(join(root, relative(files.root, mutant.file)), applyMutant(readFileSync(mutant.file, "utf8"), mutant));

  return { root, checkFile: join(root, relative(files.root, resolve(checkFile))), remove: () => rmSync(root, { recursive: true, force: true }) };
}
