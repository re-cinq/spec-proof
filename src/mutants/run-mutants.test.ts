import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { statementsOf } from "../lint/declarations.js";
import { loadedSources } from "../maude/loaded-sources.js";
import { stepsOf } from "../behavior/steps-of.js";
import { copyWithMutant, modelFiles } from "./copy-model.js";
import { mutantsOf, type Mutant } from "./mutations.js";
import { mutantsText } from "./mutants-text.js";
import { runMutants } from "./run-mutants.js";

const FIXTURES = join(dirname(fileURLToPath(import.meta.url)), "fixtures");
const LAMP = { checkFile: join(FIXTURES, "lamp", "check.maude"), module: "LAMP-CHECK" };
const LAMP_TESTS = ["node", join(FIXTURES, "lamp-tests.mjs")];
const LIBRARY = { checkFile: "examples/tutorials/library-settled/check.maude", module: "LIBRARY-SETTLED-CHECK" };

describe("runMutants on the lamp model, whose tests need rule switch-on", () => {
  const report = runMutants({ ...LAMP, command: LAMP_TESTS });

  it("kills the removal of switch-on, lets the removal of switch-off survive, sets aside a shade nobody reads and a guard whose variable is left unbound", () => {
    expect(report.mutants.map(({ kind, line, outcome }) => [kind, line, outcome])).toEqual([
      ["branches-swapped", 17, "equivalent"],
      ["guard-dropped", 20, "invalid"],
      ["rule-removed", 20, "killed"],
      ["rule-removed", 21, "survived"],
    ]);
  });

  it("counts 4 mutants: 1 killed, 1 survived, 1 equivalent, 1 invalid, 0 unbounded", () => {
    expect(report.counts).toEqual({ mutants: 4, killed: 1, survived: 1, equivalent: 1, invalid: 1, unbounded: 0, leftOut: 0 });
  });

  it("tells the survivor as file:line, kind and the statement, then the counts", () => {
    expect(mutantsText(report, FIXTURES)).toEqual([
      "lamp/check.maude:21  rule-removed  rl [switch-off] : { lamp(on) glow(warm) } => { lamp(off) } .",
      "4 mutants: 1 killed, 1 survived, 1 equivalent, 1 invalid, 0 unbounded",
    ]);
  });
});

describe("runMutants on the counter model, whose guard N < 2 is all that stops it", () => {
  const COUNTER = { checkFile: join(FIXTURES, "counter", "check.maude"), module: "COUNTER-CHECK" };
  const report = runMutants({ ...COUNTER, command: ["node", "-e", "process.exit(0)"], mutantTimeoutMs: 2000 });

  it("calls the dropped guard of tick unbounded, since Maude does not finish it in 2 seconds", () => {
    expect(report.mutants.filter(({ kind }) => kind === "guard-dropped").map(({ line, outcome }) => [line, outcome])).toEqual([[15, "unbounded"]]);
  });

  it("lists the unbounded mutant as not tested, before the counts", () => {
    expect(mutantsText(report, FIXTURES).filter((line) => line.includes("guard-dropped"))).toEqual([
      "counter/check.maude:15  guard-dropped  not tested, its states grow without bound  crl [tick] : { count(N) } => { count(s N) } if N < 2 .",
    ]);
  });
});

describe("runMutants options and refusals", () => {
  it("runs 1 mutant and leaves out 2 when the limit is 1", () => {
    expect(runMutants({ ...LAMP, command: LAMP_TESTS, limit: 1 }).counts).toEqual({ mutants: 3, killed: 1, survived: 0, equivalent: 1, invalid: 1, unbounded: 0, leftOut: 1 });
  });

  it("stops with the output of the tests when they fail on the unchanged model", () => {
    expect(() => runMutants({ ...LAMP, command: ["node", "-e", "console.log('red');process.exit(1)"] })).toThrow(
      new Error("The tests fail on the model as it is, so no mutant means anything yet:\nred"),
    );
  });

  it("refuses --only other.maude, which the model does not load", () => {
    expect(() => runMutants({ ...LAMP, command: LAMP_TESTS, only: "other.maude" })).toThrow(new Error(`other.maude is not a file the model loads; the files are: ${LAMP.checkFile}`));
  });
});

const cli = (...parameters: string[]) => spawnSync("npx", ["tsx", "src/cli.ts", "mutants", ...parameters], { encoding: "utf8" });

describe("spec-proof mutants", () => {
  it("prints the one survivor of the lamp model and exits 1", () => {
    const { status, stdout } = cli(LAMP.checkFile, LAMP.module, "--", ...LAMP_TESTS);

    expect({ status, stdout }).toEqual({
      status: 1,
      stdout: "src/mutants/fixtures/lamp/check.maude:21  rule-removed  rl [switch-off] : { lamp(on) glow(warm) } => { lamp(off) } .\n4 mutants: 1 killed, 1 survived, 1 equivalent, 1 invalid, 0 unbounded\n",
    });
  });

  it("exits 2 with the usage when no test command follows --", () => {
    const { status, stderr } = cli(LAMP.checkFile, LAMP.module, "--");

    expect({ status, usage: stderr.startsWith("usage:") }).toEqual({ status: 2, usage: true });
  });
});

describe("copyWithMutant", () => {
  it("gives the settled library, which loads the kernel by a relative path, the steps it has in place when the mutant changes nothing", () => {
    const files = modelFiles(LIBRARY.checkFile);
    const { original, line, file } = mutantsOf(statementsOf(loadedSources(LIBRARY.checkFile))).filter(({ kind }) => kind === "rule-removed")[0] as Mutant;
    const copy = copyWithMutant(LIBRARY.checkFile, files, { kind: "rule-removed", file, line, original, mutated: original });

    try {
      expect(stepsOf({ checkFile: copy.checkFile, module: LIBRARY.module }).steps).toEqual(stepsOf(LIBRARY).steps);
    } finally {
      copy.remove();
    }
  });
});
