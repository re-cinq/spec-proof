import { spawnSync } from "node:child_process";
import { relative, resolve } from "node:path";
import { stepsOf, type Model } from "../behavior/steps-of.js";
import { enforce } from "../enforce.js";
import { statementsOf } from "../lint/declarations.js";
import { loadedSources } from "../maude/loaded-sources.js";
import { copyWithMutant, modelFiles } from "./copy-model.js";
import { mutantsOf, type Mutant } from "./mutations.js";

export type Outcome = "killed" | "survived" | "equivalent" | "invalid";

export interface MutantResult extends Mutant {
  outcome: Outcome;
}

export interface MutantCounts {
  mutants: number;
  killed: number;
  survived: number;
  equivalent: number;
  invalid: number;
  /** mutants not looked at, because --limit had been reached */
  leftOut: number;
}

export interface MutantsReport {
  mutants: MutantResult[];
  counts: MutantCounts;
}

export interface MutantsRun extends Model {
  /** the test command and its arguments, run with no shell */
  command: string[];
  only?: string;
  limit?: number;
  progress?: (line: string) => void;
}

const TEST_COMMAND_MS = 10 * 60 * 1000;

function runTestCommand(command: string[], environment: NodeJS.ProcessEnv): { passed: boolean; output: string } {
  const [program = "", ...parameters] = command;
  const run = spawnSync(program, parameters, { env: environment, encoding: "utf8", timeout: TEST_COMMAND_MS, maxBuffer: 1 << 28 });

  enforce((run.error as NodeJS.ErrnoException | undefined)?.code !== "ENOENT", `The test command did not start: ${run.error?.message}`);

  return { passed: run.status === 0, output: `${run.stdout}\n${run.stderr}`.trim() };
}

const withoutModelCopy = (): NodeJS.ProcessEnv => {
  const { SPEC_PROOF_MODEL_FROM, SPEC_PROOF_MODEL_TO, ...environment } = process.env;

  return environment;
};

const behaviourOf = (model: Model): string => {
  const { steps, states } = stepsOf(model);

  return JSON.stringify({ steps, states });
};

function countsOf(results: MutantResult[], leftOut: number): MutantCounts {
  const count = (outcome: Outcome): number => results.filter((result) => result.outcome === outcome).length;

  return { mutants: results.length, killed: count("killed"), survived: count("survived"), equivalent: count("equivalent"), invalid: count("invalid"), leftOut };
}

/** Changes the model one small place at a time, and runs the project's tests on each change: a change the tests do not notice is a survivor. */
export function runMutants({ checkFile, module, command, only, limit, progress = () => undefined }: MutantsRun): MutantsReport {
  const files = modelFiles(checkFile);
  const wanted = only === undefined ? undefined : resolve(only);

  enforce(wanted === undefined || files.own.includes(wanted), `${only} is not a file the model loads; the files are: ${files.own.join(", ")}`);
  const baseline = runTestCommand(command, withoutModelCopy());

  enforce(baseline.passed, `The tests fail on the model as it is, so no mutant means anything yet:\n${baseline.output}`);
  const original = behaviourOf({ checkFile, module });
  const statements = statementsOf(loadedSources(checkFile).filter(({ file }) => files.own.includes(file) && (wanted === undefined || file === wanted)));
  const mutants = mutantsOf(statements);
  const results: MutantResult[] = [];
  let ran = 0;

  for (const [at, mutant] of mutants.entries()) {
    if (limit !== undefined && ran >= limit) {
      return { mutants: results, counts: countsOf(results, mutants.length - at) };
    }
    progress(`mutant ${at + 1} of ${mutants.length}: ${relative(process.cwd(), mutant.file)}:${mutant.line} ${mutant.kind}`);
    const copy = copyWithMutant(checkFile, files, mutant);

    try {
      const outcome = outcomeOf(copy.checkFile, module, original, () => runTestCommand(command, { ...process.env, SPEC_PROOF_MODEL_FROM: files.root, SPEC_PROOF_MODEL_TO: copy.root }).passed);

      ran += outcome === "survived" || outcome === "killed" ? 1 : 0;
      results.push({ ...mutant, outcome });
    } finally {
      copy.remove();
    }
  }

  return { mutants: results, counts: countsOf(results, 0) };
}

function outcomeOf(checkFile: string, module: string, original: string, testsPass: () => boolean): Outcome {
  let changed: string;

  try {
    changed = behaviourOf({ checkFile, module });
  } catch {
    return "invalid";
  }

  return changed === original ? "equivalent" : testsPass() ? "survived" : "killed";
}
