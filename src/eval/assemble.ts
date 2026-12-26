import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { specText, type Pair } from "./corpus.js";

const PACKAGE = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

export interface WorkFolder {
  folder: string;
  taskFolder: string;
  model: string;
  check: string;
  module: string;
}

export const workFolder = (pair: Pair, folder: string): WorkFolder => {
  const taskFolder = join(folder, "specs", pair.task);

  return { folder, taskFolder, model: join(taskFolder, "spec.maude"), check: join(taskFolder, "check.maude"), module: `${pair.task.toUpperCase()}-CHECK` };
};

/** Lays out what a converter gets: the kernel, the teaching example, the skill, the models it builds on, and the task's spec as this variant reads. */
export function assemble(pair: Pair, variant: string, folder: string): WorkFolder {
  const work = workFolder(pair, folder);

  for (const part of ["kernel", "examples", "skills"]) {
    cpSync(join(PACKAGE, part), join(folder, part), { recursive: true });
  }
  for (const spec of pair.builtOn) {
    cpSync(join(pair.folder, "specs", spec), join(folder, "specs", spec), { recursive: true });
  }
  mkdirSync(work.taskFolder, { recursive: true });
  writeFileSync(join(work.taskFolder, "spec.md"), specText(pair, variant));

  return work;
}

/** Puts the reference model of a variant where a converter would have written its own. */
export function placeReference(pair: Pair, variant: string, work: WorkFolder): void {
  for (const file of ["spec.maude", "check.maude"]) {
    cpSync(join(pair.folder, "reference", variant, file), join(work.taskFolder, file));
  }
}
