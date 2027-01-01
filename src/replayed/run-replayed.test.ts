import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { enforce } from "../enforce.js";
import { runReplayed } from "./run-replayed.js";

const PORCH = "src/vitest/fixtures/porch.maude";
const PORCH_RULES = ["porch-darkens", "porch-is-mended", "porch-lights"];
const PORCH_TESTS = ["npx", "vitest", "run", "--config", "src/vitest/fixtures/vitest.config.ts", "--reporter=dot", "porch-timer.case"];
const PASSING = ["node", "-e", "process.exit(0)"];
const FAILING = ["node", "-e", "console.log('red');process.exit(1)"];
const TESTS_FAIL = "The tests fail, so what they replay means nothing yet:\nred";

/** A test command that does no more than write the one record a testModel call would. */
function recording(replayed: string[], facts: string[] = ["lamp"], model: string = PORCH): string[] {
  const record = JSON.stringify({ module: "PORCH-CHECK", files: [resolve(model)], replayed, facts, leftOut: { facts: {}, rules: {}, forbiddenCalls: {} } });

  return ["node", "-e", `require("node:fs").writeFileSync(require("node:path").join(process.env.SPEC_PROOF_REPLAYED_TO, "porch.json"), ${JSON.stringify(record)})`];
}

const freshFolder = (): string => mkdtempSync(join(tmpdir(), "spec-proof-replayed-"));

/** A file of one module with the given lines, in a folder of its own. */
function modelOf(...body: string[]): string {
  const file = join(freshFolder(), "model.maude");

  writeFileSync(file, ["mod MODEL is", "  including SOUP .", ...body, "endm", ""].join("\n"));

  return file;
}

/** What the porch tests replay; a run that writes no record at all replays nothing. */
function replayedByPorchTests(filter: string): string[] {
  try {
    return runReplayed({ files: [PORCH], command: [...PORCH_TESTS, "-t", filter] }).replayed;
  } catch (error) {
    enforce(error instanceof Error && error.message === "The test command ran no testModel that tests rules.", String(error));

    return [];
  }
}

const cli = (...parameters: string[]) => spawnSync("npx", ["tsx", "src/cli.ts", "replayed", ...parameters], { encoding: "utf8" });

describe("runReplayed", () => {
  it("runs the command with SPEC_PROOF_REQUIRED=1 and removes the folder of SPEC_PROOF_REPLAYED_TO after reading it", () => {
    const seen = join(freshFolder(), "seen.json");
    const [program = "", flag = "", script = ""] = recording(PORCH_RULES);
    const noting = `require("node:fs").writeFileSync(${JSON.stringify(seen)}, JSON.stringify({ folder: process.env.SPEC_PROOF_REPLAYED_TO, required: process.env.SPEC_PROOF_REQUIRED }))`;

    runReplayed({ files: [PORCH], command: [program, flag, `${noting};${script}`] });
    const { folder, required } = JSON.parse(readFileSync(seen, "utf8")) as { folder: string; required: string };

    expect({ required, folderLeft: existsSync(folder) }).toEqual({ required: "1", folderLeft: false });
  });

  it("throws that the command did not start for the unknown program no-such-test-command", () => {
    expect(() => runReplayed({ files: [PORCH], command: ["no-such-test-command"] })).toThrow(new Error("The test command did not start: spawnSync no-such-test-command ENOENT"));
  });

  it("throws with the output red of a test command that exits 1", () => {
    expect(() => runReplayed({ files: [PORCH], command: FAILING })).toThrow(new Error(TESTS_FAIL));
  });

  it("removes the folder of SPEC_PROOF_REPLAYED_TO when the test command exits 1", () => {
    const seen = join(freshFolder(), "seen.txt");
    const noting = `require("node:fs").writeFileSync(${JSON.stringify(seen)}, process.env.SPEC_PROOF_REPLAYED_TO);process.exit(1)`;
    const failure = (() => {
      try {
        return runReplayed({ files: [PORCH], command: ["node", "-e", noting] });
      } catch (error) {
        return error;
      }
    })();

    expect({ failed: failure instanceof Error, folderLeft: existsSync(readFileSync(seen, "utf8")) }).toEqual({ failed: true, folderLeft: false });
  });

  it("throws that no testModel ran when a passing command writes no record", () => {
    expect(() => runReplayed({ files: [PORCH], command: PASSING })).toThrow(new Error("The test command ran no testModel that tests rules."));
  });

  it("throws no such file for gone.maude", () => {
    expect(() => runReplayed({ files: ["gone.maude"], command: PASSING })).toThrow(new Error("no such file: gone.maude"));
  });

  it("throws that the models have no rules for a model of words only", () => {
    const words = join(freshFolder(), "words.maude");

    writeFileSync(words, ["mod WORDS is", "  including SOUP .", "endm", ""].join("\n"));

    expect(() => runReplayed({ files: [words], command: PASSING })).toThrow(new Error("The models given have no rules."));
  });

  it("throws that the models have no rules for a model whose only rule has no label", () => {
    const unlabelled = modelOf("  sort Light .", "  op lamp : -> Light [ctor] .", "  rl lamp => lamp .");

    expect(() => runReplayed({ files: [unlabelled], command: PASSING })).toThrow(new Error("The models given have no rules."));
  });

  it("names the shared labels a-moves and b-moves once each, sorted, before the test command runs", () => {
    const rules = ["  rl [b-moves] : none => none .", "  rl [a-moves] : none => none ."];
    const marker = join(freshFolder(), "ran");
    const command = ["node", "-e", `require("node:fs").writeFileSync(${JSON.stringify(marker)}, "")`];
    let message = "";

    try {
      runReplayed({ files: [modelOf(...rules), modelOf(...rules), modelOf(...rules)], command });
    } catch (error) {
      message = String(error instanceof Error ? error.message : error);
    }

    expect({ message, ran: existsSync(marker) }).toEqual({
      message: "Two rules of the models given share a label, and the report could not tell them apart: a-moves, b-moves",
      ran: false,
    });
  });

  it.each([
    ["the same path", PORCH],
    ["its full path", resolve(PORCH)],
  ])("counts 3 rules and 1 fact when porch.maude is given again by %s", (_spelling, again) => {
    expect(runReplayed({ files: [PORCH, again], command: recording(PORCH_RULES) })).toMatchObject({ rules: 3, facts: 1 });
  });

  it("takes red, green, _holds_ and the twice declared open as the 4 facts of a model, and not the Light dark", () => {
    const model = modelOf(
      "  sort Light .",
      "  op dark : -> Light [ctor] .",
      "  ops red green : -> Fact [ctor] .",
      "  op _holds_ : Light Light -> Fact [ctor] .",
      "  op open : -> Fact [ctor] .",
      "  op open : Light -> Fact [ctor] .",
      "  rl [lamp-moves] : red => green .",
    );

    expect(runReplayed({ files: [model], command: recording(["lamp-moves"], ["green", "_holds_", "dark"], model) })).toMatchObject({
      facts: 4,
      compared: ["_holds_", "green"],
      unexplainedFacts: [
        { name: "red", file: model, line: 5 },
        { name: "open", file: model, line: 7 },
      ],
    });
  });

  it("takes noNames and named of the sort NameQueue below Fact as facts, and not the function added", () => {
    const model = modelOf(
      "  sorts Name Queue NameQueue .",
      "  subsorts NameQueue < Queue < Fact .",
      "  op NameQueue.noNames : -> NameQueue [ctor] .",
      "  op named : Name -> NameQueue [ctor] .",
      "  op added : NameQueue Name -> NameQueue .",
      "  rl [name-goes] : NameQueue.noNames => none .",
    );

    expect(runReplayed({ files: [model], command: recording(["name-goes"], ["noNames"], model) })).toMatchObject({
      facts: 2,
      compared: ["noNames"],
      unexplainedFacts: [{ name: "named", file: model, line: 6 }],
    });
  });

  it("finds the fact came when the subsort Arrival < Fact stands in a file the model loads", () => {
    const words = modelOf("  sort Arrival .", "  subsort Arrival < Fact .");
    const model = join(freshFolder(), "events.maude");

    writeFileSync(model, [`load ${words}`, "mod EVENTS is", "  op came : -> Arrival [ctor] .", "  rl [guest-comes] : none => came .", "endm", ""].join("\n"));

    expect(runReplayed({ files: [model], command: recording(["guest-comes"], [], model) }).unexplainedFacts).toMatchObject([{ name: "came", file: model, line: 3 }]);
  });

  it.each([
    ["two rules", "  rl [a-moves] : none => none . rl [b-moves] : none => none ."],
    ["two facts", "  op lamp : -> Fact [ctor] . op bell : -> Fact [ctor] ."],
  ])("refuses line 4 of a model that holds %s", (_held, crowded) => {
    const model = modelOf("  rl [c-moves] : none => none .", crowded);

    expect(() => runReplayed({ files: [model], command: PASSING })).toThrow(
      new Error(`${relative(process.cwd(), model)}:4 holds two statements, and only the first would be read: write one on each line, and end it with " ."`),
    );
  });

  it.each(["  mb receipt(COUNT) : Fact .", "  cmb receipt(COUNT): Fact if COUNT = one ."])("refuses line 4 of a model that makes a fact by %s", (membership) => {
    const model = modelOf("  rl [a-moves] : none => none .", membership);

    expect(() => runReplayed({ files: [model], command: PASSING })).toThrow(
      new Error(`${relative(process.cwd(), model)}:4 makes a fact by a membership, and the report knows a fact by the range of its operator: give the operator the range Fact`),
    );
  });

  it("gives lamp the statements porch:P1 and porch:P2, whose tags stand above its two declarations, and bell none", () => {
    const folder = freshFolder();
    const model = join(folder, "model.maude");
    const declarations = [
      "  sort Light .",
      "  op dark : -> Light [ctor] .",
      "  *** @stmt P1 @cfc8e41f",
      "  op lamp : -> Fact [ctor] .",
      "",
      "  *** @stmt P2 @df20c761",
      "  op lamp : Light -> Fact [ctor] .",
      "",
      "  op bell : -> Fact [ctor] .",
      "  *** @stmt P3 @27ef240b",
      "  rl [lamp-moves] : lamp => bell .",
    ];

    writeFileSync(join(folder, "porch.md"), readFileSync("src/vitest/fixtures/porch.md"));
    writeFileSync(model, ["*** @spec porch porch.md", "mod MODEL is", "  including SOUP .", ...declarations, "endm", ""].join("\n"));

    expect(runReplayed({ files: [model], command: recording(["lamp-moves"], [], model) }).unexplainedFacts.map(({ name, statements }) => ({ name, statements }))).toEqual([
      { name: "lamp", statements: ["porch:P1", "porch:P2"] },
      { name: "bell", statements: [] },
    ]);
  });

  it("counts 2 facts lamp, each with its own place and statement, for two models that declare one each", () => {
    const lampModel = (module: string, statement: string): string => {
      const folder = freshFolder();
      const model = join(folder, "model.maude");
      const body = [`  *** @stmt ${statement}`, "  op lamp : -> Fact [ctor] .", `  rl [${module.toLowerCase()}-moves] : lamp => lamp .`];

      writeFileSync(join(folder, "porch.md"), readFileSync("src/vitest/fixtures/porch.md"));
      writeFileSync(model, ["*** @spec porch porch.md", `mod ${module} is`, "  including SOUP .", ...body, "endm", ""].join("\n"));

      return model;
    };
    const porch = lampModel("PORCH", "P1 @cfc8e41f");
    const shed = lampModel("SHED", "P2 @df20c761");
    const { facts, unexplainedFacts } = runReplayed({ files: [porch, shed], command: recording(["porch-moves"], [], porch) });

    expect({ facts, unexplainedFacts }).toEqual({
      facts: 2,
      unexplainedFacts: [
        { name: "lamp", file: porch, line: 5, statements: ["porch:P1"] },
        { name: "lamp", file: shed, line: 5, statements: ["porch:P2"] },
      ],
    });
  });

  it.each([
    ["no-such-name", "matches no test"],
    ["facts the code does not read", "keeps only the facts test"],
  ])("replays no porch rule when Vitest runs with -t %s, which %s", (filter) => {
    expect(replayedByPorchTests(filter)).toEqual([]);
  }, 60_000);
});

describe("spec-proof replayed", () => {
  it("tells porch-is-mended as unexplained with its two statements, porch-darkens as left out, and exits 1, on the porch tests run by Vitest", () => {
    const { status, stdout } = cli(PORCH, "--", ...PORCH_TESTS);

    expect({ status, stdout }).toEqual({
      status: 1,
      stdout: [
        "1 rule is replayed by no test, and no test says why:",
        `  ${PORCH}:25  porch-is-mended  porch:P3 porch:P4`,
        "Left out by every test that meets it:",
        "  rule porch-darkens  PORCH-CHECK: a timer darkens it",
        "1 of 3 rules replayed, 1 left out with a reason, 1 unexplained",
        "1 of 1 facts compared, 0 left out with a reason, 0 unexplained",
        "",
      ].join("\n"),
    });
  }, 60_000);

  it("exits 0 when the record replays all 3 porch rules", () => {
    const { status, stdout } = cli(PORCH, "--", ...recording(PORCH_RULES));

    expect({ status, stdout }).toEqual({ status: 0, stdout: "3 of 3 rules replayed, 0 left out with a reason, 0 unexplained\n1 of 1 facts compared, 0 left out with a reason, 0 unexplained\n" });
  });

  it("exits 1 when all 3 porch rules are replayed and no record compares the fact lamp", () => {
    const { status, stdout } = cli(PORCH, "--", ...recording(PORCH_RULES, []));

    expect({ status, stdout }).toEqual({
      status: 1,
      stdout: [
        "1 fact is compared by no test, and no test says why:",
        `  ${PORCH}:11  lamp`,
        "3 of 3 rules replayed, 0 left out with a reason, 0 unexplained",
        "0 of 1 facts compared, 0 left out with a reason, 1 unexplained",
        "",
      ].join("\n"),
    });
  });

  it("prints the report as JSON with the relative path of a model given by its full path", () => {
    const { status, stdout } = cli("--json", resolve(PORCH), "--", ...recording(["porch-darkens", "porch-lights"], []));

    expect({ status, report: status === 1 ? (JSON.parse(stdout) as unknown) : stdout }).toEqual({
      status: 1,
      report: {
        rules: 3,
        replayed: ["porch-darkens", "porch-lights"],
        unexplained: [{ label: "porch-is-mended", file: PORCH, line: 25, statements: ["porch:P3", "porch:P4"] }],
        facts: 1,
        compared: [],
        unexplainedFacts: [{ name: "lamp", file: PORCH, line: 11, statements: [] }],
        leftOutEverywhere: [],
        coveredElsewhere: [],
        forbiddenCalls: [],
      },
    });
  });

  it("exits 2 with the output red when the test command exits 1", () => {
    const { status, stderr } = cli(PORCH, "--", ...FAILING);

    expect({ status, stderr }).toEqual({ status: 2, stderr: `${TESTS_FAIL}\n` });
  });

  it.each([
    ["no model file stands before --", ["--", ...PASSING]],
    ["no test command follows --", [PORCH, "--"]],
  ])("exits 2 with a usage that lists replayed when %s", (_missing, parameters) => {
    const { status, stderr } = cli(...parameters);

    expect({ status, listed: stderr.includes("spec-proof replayed [--json] <model.maude>... -- <test command...>") }).toEqual({ status: 2, listed: true });
  });
});
