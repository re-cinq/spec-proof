import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { enforce } from "../enforce.js";

export const ORIGINAL = "original";

export interface Mutant {
  name: string;
  kind: string;
  /** one whole line of the original spec */
  replace: string;
  /** the lines that take its place */
  with: string[];
  /** the statements, by their words, any one of which must carry a finding */
  expect: string[];
  /** other statements the change may also break, such as an example it contradicts */
  also?: string[];
}

export interface Pair {
  name: string;
  folder: string;
  task: string;
  builtOn: string[];
  mutants: Mutant[];
  /** findings the original is known to have: each entry lists statements, any one of which may carry it */
  known: string[][];
  allowedSkips: string[];
}

const json = <Shape>(file: string, otherwise: Shape): Shape => (existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as Shape) : otherwise);

/** A pair is a folder: specs/<name>/ for each spec, pair.json naming the task, and the reference models with what they must find. */
export function loadPair(folder: string): Pair {
  const { task } = json<{ task?: string }>(join(folder, "pair.json"), {});

  enforce(task, `${folder}/pair.json names no task`);
  const specs = readdirSync(join(folder, "specs"));

  enforce(specs.includes(task), `${folder}/specs has no folder for the task ${task}`);

  return {
    name: folder.split("/").filter(Boolean).at(-1) ?? folder,
    folder,
    task,
    builtOn: specs.filter((spec) => spec !== task),
    mutants: json<Mutant[]>(join(folder, "mutants.json"), []),
    known: json<string[][]>(join(folder, "known.json"), []),
    allowedSkips: json<string[]>(join(folder, "allowed-skips.json"), []),
  };
}

export const variantsOf = (pair: Pair): string[] => [ORIGINAL, ...pair.mutants.map(({ name }) => name)];

/** The task's spec as one variant reads: the original, or the original with one mutant's line replaced. */
export function specText(pair: Pair, variant: string): string {
  const original = readFileSync(join(pair.folder, "specs", pair.task, "spec.md"), "utf8");

  if (variant === ORIGINAL) {
    return original;
  }
  const mutant = pair.mutants.find(({ name }) => name === variant);
  const lines = original.split("\n");

  enforce(mutant, `${pair.name} has no variant ${variant}`);
  enforce(lines.filter((line) => line === mutant.replace).length === 1, `${pair.name}/${variant}: the line to replace must be in the spec exactly once`);

  return lines.flatMap((line) => (line === mutant.replace ? mutant.with : [line])).join("\n");
}
