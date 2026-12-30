import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmdirSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import ts from "typescript";
import { inputsOf, stepsOf, type ModelSteps, type OperatorOfModel } from "./steps-of.js";
import { matchByName } from "./parameter-names.js";
import { testFileText, urlPath } from "./test-file.js";

const libraryModel = { checkFile: "examples/tutorials/library-settled/check.maude", module: "LIBRARY-SETTLED-CHECK" };
const library = stepsOf(libraryModel);
const listable = library.operators.filter(({ domain }) => domain.every((sort) => inputsOf(libraryModel, sort).length > 0));

interface VitestReport {
  numFailedTestSuites: number;
  testResults: Array<{ assertionResults: Array<{ status: string; fullName: string; title: string; ancestorTitles: string[] }> }>;
}

const linesOf = (model: ModelSteps = library, operators: OperatorOfModel[] = listable): string[] =>
  testFileText(model, "../specs/library/check.maude", operators).split("\n");

describe("testFileText head", () => {
  it("imports notWrittenYet and testModel, and locates ../specs/library/check.maude beside the test file", () => {
    expect(linesOf().slice(0, 4)).toEqual([
      'import { notWrittenYet, testModel } from "@re-cinq/spec-proof/vitest";',
      "",
      "testModel(",
      '  { checkFile: new URL("../specs/library/check.maude", import.meta.url), module: "LIBRARY-SETTLED-CHECK" },',
    ]);
  });
});

describe("testFileText check file path", () => {
  it('writes "../spec#v1/50% done?/check.maude" with #, %, space and ? percent-encoded', () => {
    expect(testFileText(library, "../spec#v1/50% done?/check.maude", []).split("\n")).toContain(
      '  { checkFile: new URL("../spec%23v1/50%25%20done%3F/check.maude", import.meta.url), module: "LIBRARY-SETTLED-CHECK" },',
    );
  });
});

describe("urlPath", () => {
  it('writes the Windows path "..\\specs\\my check.maude" as "../specs/my%20check.maude"', () => {
    expect(urlPath("..\\specs\\my check.maude", "\\")).toEqual("../specs/my%20check.maude");
  });
});

describe("testFileText start with the facts member and members", () => {
  it("names the parameters member and memberss, so that each one stands for its own fact", () => {
    const twoFacts = { ...library, starts: [{ name: "library", state: { member: ["anna"], members: ["ben"] } }] };

    expect(linesOf(twoFacts, [])).toContain("    start: (member: string[], memberss: string[]) => notWrittenYet(),");
  });
});

describe("testFileText start with the facts member' and memberPrimes", () => {
  const state = { "member'": ["anna"], memberPrimes: ["ben"] };
  const startLine = linesOf({ ...library, starts: [{ name: "library", state }] }, []).find((line) => line.includes("start:")) ?? "";
  const parameters = [...startLine.matchAll(/(\w+): string\[\]/g)].map(([, name = ""]) => name);

  it("names the parameters memberPrime and memberPrimess", () => {
    expect(parameters).toEqual(["memberPrime", "memberPrimess"]);
  });

  it('gives those parameters ["anna"] and ["ben"], each the entries of its own fact', () => {
    expect(matchByName(parameters, state, true)).toEqual({ args: [["anna"], ["ben"]], unmatched: [] });
  });
});

describe("testFileText rules", () => {
  it("writes member-reserves with the string parameters member and other", () => {
    expect(linesOf()).toContain('    "member-reserves": (member: string, other: string) => notWrittenYet(),');
  });

  it("types the variables COUNT 2, URGENT true and LOAN { lentTo } as number, boolean and unknown", () => {
    const offers = { COUNT: 2, URGENT: true, LOAN: { lentTo: "anna" } };
    const model = { ...library, rules: [{ label: "member-renews", offers, declared: {}, left: "", where: "" }] };

    expect(linesOf(model)).toContain('    "member-renews": (count: number, urgent: boolean, loan: unknown) => notWrittenYet(),');
  });

  it("names the variables NEW and THE-MEMBER as the identifiers _new and the_member", () => {
    const model = { ...library, rules: [{ label: "member-joins", offers: { NEW: "cleo", "THE-MEMBER": "anna" }, declared: {}, left: "", where: "" }] };

    expect(linesOf(model)).toContain('    "member-joins": (_new: string, the_member: string) => notWrittenYet(),');
  });
});

const passing = (offers: Record<string, string>): ModelSteps => ({ ...library, rules: [{ label: "member-passes", offers, declared: {}, left: "", where: "" }] });

describe("testFileText primed variables", () => {
  it("writes MEMBER, MEMBER' and MEMBER'' as member, memberPrime and memberPrimePrime", () => {
    expect(linesOf(passing({ MEMBER: "anna", "MEMBER'": "ben", "MEMBER''": "cleo" }))).toContain(
      '    "member-passes": (member: string, memberPrime: string, memberPrimePrime: string) => notWrittenYet(),',
    );
  });
});

describe("testFileText start", () => {
  it("writes start with the string lists members and books of the library start state", () => {
    expect(linesOf()).toContain("    start: (members: string[], books: string[]) => notWrittenYet(),");
  });

  it("types the facts limit 3, closed true and loan { lentTo } as number[], boolean[] and unknown[]", () => {
    const state = { limit: [3], closed: [true], loan: [{ lentTo: "anna" }] };

    expect(linesOf({ ...library, starts: [{ name: "library", state }] })).toContain(
      "    start: (limits: number[], closeds: boolean[], loans: unknown[]) => notWrittenYet(),",
    );
  });
});

describe("testFileText reader", () => {
  it("writes a reader with one key each for member, book, reserved and refused, and closes the call", () => {
    const lines = linesOf(library, []);

    expect(lines.slice(lines.indexOf("  },"))).toEqual([
      "  },",
      "  () => ({",
      "    member: notWrittenYet(),",
      "    book: notWrittenYet(),",
      "    reserved: notWrittenYet(),",
      "    refused: notWrittenYet(),",
      "  }),",
      ");",
    ]);
  });
});

describe("testFileText operators", () => {
  it("writes lend with the parameters member and state in a second testModel call without a reader", () => {
    const lines = linesOf(library, listable.filter(({ name }) => name === "lend"));

    expect(lines.slice(lines.indexOf(");") + 1)).toEqual([
      "",
      "testModel(",
      '  { checkFile: new URL("../specs/library/check.maude", import.meta.url), module: "LIBRARY-SETTLED-CHECK" },',
      "  {",
      "    lend: (member: string, state: Record<string, unknown[]>) => notWrittenYet(),",
      "  },",
      ");",
    ]);
  });

  it("numbers the two Member and two Soup arguments of swap as member1, member2, state1 and state2", () => {
    const swap = { name: "swap", domain: ["Member", "Member", "Soup", "Soup"], range: "Soup" };

    expect(linesOf(library, [swap])).toContain(
      "    swap: (member1: string, member2: string, state1: Record<string, unknown[]>, state2: Record<string, unknown[]>) => notWrittenYet(),",
    );
  });

  it("types the Nat and Bool arguments of renew as number and boolean", () => {
    const renew = { name: "renew", domain: ["Nat", "Bool"], range: "Soup" };

    expect(linesOf(library, [renew])).toContain("    renew: (nat: number, bool: boolean) => notWrittenYet(),");
  });

  it("leaves out the second testModel call when no operator has listable inputs", () => {
    expect(linesOf(library, []).filter((line) => line === "testModel(")).toEqual(["testModel("]);
  });
});

const cli = (...parameters: string[]) => spawnSync("npx", ["tsx", "src/cli.ts", "test-file", ...parameters], { encoding: "utf8" });
const LIBRARY = [libraryModel.checkFile, libraryModel.module];

describe("spec-proof test-file", () => {
  const fixtures = "src/behavior/fixtures";
  const generated = `${fixtures}/generated`;
  let folder = "";

  beforeAll(() => {
    mkdirSync(generated, { recursive: true });
    folder = mkdtempSync(`${generated}/library-`);
  });

  afterAll(() => {
    rmSync(folder, { recursive: true, force: true });
    [generated, fixtures].filter((one) => existsSync(one) && readdirSync(one).length === 0).forEach((one) => rmdirSync(one));
  });

  it("prints the library test file to standard output with the check file relative to the working directory", () => {
    const { status, stdout } = cli(...LIBRARY);

    expect({ status, stdout }).toEqual({ status: 0, stdout: `${testFileText(library, libraryModel.checkFile, listable)}\n` });
  }, 60_000);

  it("writes library.test.ts with the check file relative to its folder and exits 0", () => {
    const out = `${folder}/library.test.ts`;
    const { status } = cli(...LIBRARY, "--out", out);
    const checkFile = "../../../../../examples/tutorials/library-settled/check.maude";

    expect({ status, written: readFileSync(out, "utf8") }).toEqual({ status: 0, written: `${testFileText(library, checkFile, listable)}\n` });
  }, 60_000);

  it("refuses the existing file kept.test.ts with exit code 2 and leaves it untouched", () => {
    const out = `${folder}/kept.test.ts`;
    writeFileSync(out, "written by hand");
    const { status, stderr } = cli(...LIBRARY, "--out", out);

    expect({ status, stderr, kept: readFileSync(out, "utf8") }).toEqual({
      status: 2,
      stderr: `${out} already exists, and test-file does not overwrite a file: remove it or give another --out.\n`,
      kept: "written by hand",
    });
  }, 60_000);

  const diagnosticsOf = (file: string): string[] => {
    const program = ts.createProgram([file], {
      strict: true,
      noUncheckedIndexedAccess: true,
      noEmit: true,
      skipLibCheck: true,
      target: ts.ScriptTarget.ES2023,
      module: ts.ModuleKind.NodeNext,
      moduleResolution: ts.ModuleResolutionKind.NodeNext,
      types: ["node"],
      paths: { "@re-cinq/spec-proof/vitest": [resolve("src/vitest/test-model.ts")] },
    });

    return ts.getPreEmitDiagnostics(program).map(({ messageText }) => ts.flattenDiagnosticMessageText(messageText, "\n"));
  };

  it("generates a file that typechecks against testModel with 0 diagnostics", () => {
    expect(diagnosticsOf(`${folder}/library.test.ts`)).toEqual([]);
  }, 60_000);

  it("generates a file for the variables MEMBER and MEMBER' that typechecks with 0 diagnostics", () => {
    const file = `${folder}/primed.test.ts`;
    writeFileSync(file, testFileText(passing({ MEMBER: "anna", "MEMBER'": "ben" }), "check.maude", []));

    expect(diagnosticsOf(file)).toEqual([]);
  }, 60_000);

  it("generates a file that runs under Vitest with 0 failed and every step and forbidden call skipped", () => {
    const { stdout } = spawnSync("npx", ["vitest", "run", `${folder}/library.test.ts`, "--reporter=json"], { encoding: "utf8" });
    const report = JSON.parse(stdout) as VitestReport;
    const results = report.testResults.flatMap(({ assertionResults }) => assertionResults);
    const ofRules = results.filter(({ ancestorTitles }) => library.rules.some(({ label }) => ancestorTitles.includes(label)));
    const stepResults = ofRules.filter(({ title }) => !title.startsWith("refuses "));

    expect({
      failed: results.filter(({ status }) => status === "failed").map(({ fullName }) => fullName),
      suitesFailed: report.numFailedTestSuites,
      steps: stepResults.length,
      stepStatuses: [...new Set(ofRules.map(({ status }) => status))],
    }).toEqual({ failed: [], suitesFailed: 0, steps: library.steps.length, stepStatuses: ["skipped"] });
  }, 300_000);
});
