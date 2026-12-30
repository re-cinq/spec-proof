import { spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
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
    expect(() => runMutants({ ...LAMP, command: LAMP_TESTS, only: "other.maude" })).toThrow(new Error(`other.maude is not a file of the model's own; the files are: ${LAMP.checkFile}`));
  });
});

const DIMMER_SPEC = "specs/imports/dimmer/specs/dimmer/spec.maude";

function lampThatImportsDimmer(loaded = "../imports/all.maude"): string {
  const root = mkdtempSync(join(tmpdir(), "spec-proof-mutants-imports-"));
  const files = {
    "spec-proof.json": JSON.stringify({ specs: "specs", imports: ["/repositories/dimmer#v1.0.0"] }),
    "specs/imports/all.maude": "load dimmer/specs/dimmer/spec.maude\n",
    "specs/imports/dimmer/import.json": JSON.stringify({ git: "/repositories/dimmer", ref: "v1.0.0", commit: "3f9c2ab" }),
    [DIMMER_SPEC]: [
      "mod DIMMER is",
      "  including SOUP .",
      "  sort Switch .",
      "  ops on off low : -> Switch [ctor] .",
      "  op lamp : Switch -> Fact [ctor] .",
      "  rl [dim] : { lamp(on) } => { lamp(low) } .",
      "endm",
      "",
    ].join("\n"),
    "specs/lamp/check.maude": [
      "load spec-proof.maude",
      `load ${loaded}`,
      "mod LAMP-CHECK is",
      "  including DIMMER .",
      "  including STORY .",
      '  eq start("lamp") = lamp(off) .',
      "  rl [switch-on] : { lamp(off) } => { lamp(on) } .",
      "endm",
      "",
    ].join("\n"),
  };

  Object.entries({ ...files, "specs/desk/check.maude": "load spec-proof.maude\n" }).forEach(([file, text]) => {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), text);
  });

  chmodSync(join(root, DIMMER_SPEC), 0o444);
  chmodSync(join(root, "specs/lamp/check.maude"), 0o444);
  symlinkSync(join(root, "specs/lamp/gone.maude"), join(root, "specs/lamp/unused.maude"));

  return root;
}

describe("runMutants on a lamp that imports the rule dim of the dimmer repository and keeps a link unused.maude to a file that is gone", () => {
  const root = lampThatImportsDimmer();
  const deskIsCopied = "const to = process.env.SPEC_PROOF_MODEL_TO; process.exit(!to || require('node:fs').existsSync(to + '/desk/check.maude') ? 0 : 1)";
  const lamp = { checkFile: join(root, "specs/lamp/check.maude"), module: "LAMP-CHECK", command: ["node", "-e", deskIsCopied] };

  it("removes the lamp's own rule switch-on, which survives tests that need the desk model beside it in the copy, and leaves the imported rule dim alone", () => {
    expect(runMutants(lamp).mutants.map(({ file, kind, line, outcome }) => [relative(root, file), kind, line, outcome])).toEqual([
      ["specs/lamp/check.maude", "rule-removed", 7, "survived"],
    ]);
  });

  it("refuses --only for the imported spec.maude of the dimmer, which is no file of the model's own", () => {
    const imported = join(root, DIMMER_SPEC);

    expect(() => runMutants({ ...lamp, only: imported })).toThrow(
      new Error(`${imported} is not a file of the model's own; the files are: ${join(root, "specs/lamp/check.maude")}`),
    );
  });
});

describe("runMutants on a lamp that loads the dimmer through a link of its own", () => {
  function mutantsThrough(loaded: string, link: string, target: string) {
    const root = lampThatImportsDimmer(loaded);

    symlinkSync(join(root, target), join(root, link));
    const imported = readFileSync(join(root, DIMMER_SPEC), "utf8");
    const { mutants } = runMutants({ checkFile: join(root, "specs/lamp/check.maude"), module: "LAMP-CHECK", command: ["node", "-e", "process.exit(0)"] });

    return { mutants: mutants.map(({ file, kind, line, outcome }) => [relative(root, file), kind, line, outcome]), importedIsUnchanged: readFileSync(join(root, DIMMER_SPEC), "utf8") === imported };
  }
  const onlySwitchOn = { mutants: [["specs/lamp/check.maude", "rule-removed", 7, "survived"]], importedIsUnchanged: true };

  it("removes only the lamp's own rule switch-on, which survives, when dimmer.maude links to the imported file", () => {
    expect(mutantsThrough("dimmer.maude", "specs/lamp/dimmer.maude", DIMMER_SPEC)).toEqual(onlySwitchOn);
  });

  it("removes only the lamp's own rule switch-on, which survives, when the folder dimmer links to the imported folder", () => {
    expect(mutantsThrough("dimmer/spec.maude", "specs/lamp/dimmer", dirname(DIMMER_SPEC))).toEqual(onlySwitchOn);
  });
});

describe("runMutants on a check file that loads a file of the model by a full path", () => {
  function refusalOf(loadedName: string) {
    const root = mkdtempSync(join(tmpdir(), "spec-proof-mutants-full-path-"));
    const checkFile = join(root, "check.maude");

    writeFileSync(join(root, "words.maude"), ["mod WORDS is", "  including SOUP .", "endm", ""].join("\n"));
    writeFileSync(join(root, "loader.maude"), "load words.maude\n");
    writeFileSync(checkFile, ["load spec-proof.maude", `load ${join(root, loadedName)}`, "mod CHECK is", "  including WORDS .", "endm", ""].join("\n"));

    return {
      thrown: () => runMutants({ checkFile, module: "CHECK", command: ["node", "-e", "process.exit(0)"] }),
      message: `${checkFile} loads ${join(root, loadedName)} by its full path, so a changed copy of the model would still load the unchanged files: write the load relative to the file`,
    };
  }

  it.each(["words.maude", "loader.maude"])("refuses the full path of %s, through which a changed copy would still load the unchanged words.maude", (loadedName) => {
    const { thrown, message } = refusalOf(loadedName);

    expect(thrown).toThrow(new Error(message));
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
