import { spawnSync } from "node:child_process";
import { isAbsolute, relative, resolve } from "node:path";
import { stepsOf, type Model } from "../behavior/steps-of.js";
import { enforce } from "../enforce.js";
import { statementsOf } from "../lint/declarations.js";
import { loadedFile } from "../maude/load-line.js";
import { loadedSources } from "../maude/loaded-sources.js";
import { copyWithMutant, modelFiles } from "./copy-model.js";
import { mutantsOf, type Mutant } from "./mutations.js";

export type Outcome = "killed" | "survived" | "equivalent" | "invalid" | "unbounded";

export interface MutantResult extends Mutant {
  outcome: Outcome;
}

export interface MutantCounts {
  mutants: number;
  killed: number;
  survived: number;
  equivalent: number;
  invalid: number;
  /** mutants Maude did not finish: their states grow without bound, so the tests never saw them */
  unbounded: number;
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
  /** how long Maude may take on one mutant; by default ten times what the unchanged model took, and at least ten seconds */
  mutantTimeoutMs?: number;
  progress?: (line: string) => void;
}

const TEST_COMMAND_MS = 10 * 60 * 1000;
const MUTANT_FLOOR_MS = 10_000;
const MUTANT_FACTOR = 10;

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

  return { mutants: results.length, killed: count("killed"), survived: count("survived"), equivalent: count("equivalent"), invalid: count("invalid"), unbounded: count("unbounded"), leftOut };
}

/** Changes the model one small place at a time, and runs the project's tests on each change: a change the tests do not notice is a survivor. */
export function runMutants({ checkFile, module, command, only, limit, mutantTimeoutMs, progress = () => undefined }: MutantsRun): MutantsReport {
  const files = modelFiles(checkFile);
  const wanted = only === undefined ? undefined : resolve(only);

  enforce(wanted === undefined || files.own.includes(wanted), `${only} is not a file of the model's own; the files are: ${files.own.join(", ")}`);
  const sources = loadedSources(checkFile);
  const [fixedLoad] = sources.flatMap(({ file, statements }) =>
    statements
      .flatMap(({ text }) => loadedFile(text) ?? [])
      .filter((loaded) => isAbsolute(loaded) && loadedSources(loaded).some((reached) => files.own.includes(reached.file)))
      .map((loaded) => `${file} loads ${loaded}`),
  );

  enforce(fixedLoad === undefined, `${fixedLoad} by its full path, so a changed copy of the model would still load the unchanged files: write the load relative to the file`);
  const baseline = runTestCommand(command, withoutModelCopy());

  enforce(baseline.passed, `The tests fail on the model as it is, so no mutant means anything yet:\n${baseline.output}`);
  const began = Date.now();
  const original = behaviourOf({ checkFile, module });
  const timeout = mutantTimeoutMs ?? Math.max(MUTANT_FLOOR_MS, MUTANT_FACTOR * (Date.now() - began));
  const statements = statementsOf(sources.filter(({ file }) => files.own.includes(file) && (wanted === undefined || file === wanted)));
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
      const outcome = outcomeOf(copy.checkFile, module, original, timeout, () => runTestCommand(command, { ...process.env, SPEC_PROOF_MODEL_FROM: files.root, SPEC_PROOF_MODEL_TO: copy.root }).passed);

      ran += outcome === "survived" || outcome === "killed" ? 1 : 0;
      results.push({ ...mutant, outcome });
    } finally {
      copy.remove();
    }
  }

  return { mutants: results, counts: countsOf(results, 0) };
}

const TIMEOUT = "SPEC_PROOF_MAUDE_TIMEOUT_MS";

function withMaudeTimeout<Result>(milliseconds: number, work: () => Result): Result {
  const before = process.env[TIMEOUT];

  process.env[TIMEOUT] = before ?? String(milliseconds);
  try {
    return work();
  } finally {
    if (before === undefined) {
      delete process.env[TIMEOUT];
    }
  }
}

const notFinished = (error: unknown): boolean => error instanceof Error && (error.message.includes("did not finish") || notFinished(error.cause));

function outcomeOf(checkFile: string, module: string, original: string, timeout: number, testsPass: () => boolean): Outcome {
  let changed: string;

  try {
    changed = withMaudeTimeout(timeout, () => behaviourOf({ checkFile, module }));
  } catch (error) {
    return notFinished(error) ? "unbounded" : "invalid";
  }

  return changed === original ? "equivalent" : testsPass() ? "survived" : "killed";
}
