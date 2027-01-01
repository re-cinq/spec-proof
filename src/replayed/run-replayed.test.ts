import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { runReplayed } from "./run-replayed.js";

const PORCH = "src/vitest/fixtures/porch.maude";
const PORCH_RULES = ["porch-darkens", "porch-is-mended", "porch-lights"];
const PORCH_TESTS = ["npx", "vitest", "run", "--config", "src/vitest/fixtures/vitest.config.ts", "--reporter=dot", "porch-timer.case"];
const PASSING = ["node", "-e", "process.exit(0)"];
const FAILING = ["node", "-e", "console.log('red');process.exit(1)"];
const TESTS_FAIL = "The tests fail, so what they replay means nothing yet:\nred";

/** A test command that does no more than write the one record a testModel call would. */
function recording(replayed: string[]): string[] {
  const record = JSON.stringify({ module: "PORCH-CHECK", replayed, facts: ["lamp"], leftOut: { facts: {}, rules: {}, forbiddenCalls: {} } });

  return ["node", "-e", `require("node:fs").writeFileSync(require("node:path").join(process.env.SPEC_PROOF_REPLAYED_TO, "porch.json"), ${JSON.stringify(record)})`];
}

const freshFolder = (): string => mkdtempSync(join(tmpdir(), "spec-proof-replayed-"));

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
        "",
      ].join("\n"),
    });
  }, 60_000);

  it("exits 0 when the record replays all 3 porch rules", () => {
    const { status, stdout } = cli(PORCH, "--", ...recording(PORCH_RULES));

    expect({ status, stdout }).toEqual({ status: 0, stdout: "3 of 3 rules replayed, 0 left out with a reason, 0 unexplained\n" });
  });

  it("prints the report as JSON with the relative path of a model given by its full path", () => {
    const { status, stdout } = cli("--json", resolve(PORCH), "--", ...recording(["porch-darkens", "porch-lights"]));

    expect({ status, report: status === 1 ? (JSON.parse(stdout) as unknown) : stdout }).toEqual({
      status: 1,
      report: {
        rules: 3,
        replayed: ["porch-darkens", "porch-lights"],
        unexplained: [{ label: "porch-is-mended", file: PORCH, line: 25, statements: ["porch:P3", "porch:P4"] }],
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
