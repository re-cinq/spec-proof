import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { readConfig } from "../imports/import-config.js";
import { lintFiles } from "../lint/lint.js";
import { exportsFile, indexFile, writeIndex } from "./index-folder.js";
import { unmodelledSpecs } from "./unmodelled-specs.js";

const loads = (...files: string[]): string => files.map((file) => `load ${file}\n`).join("");

const CHECK = (...files: string[]): string => `*** A check.\n${loads(...files)}`;

const MODEL = (...paths: string[]): string => ["*** A model.", ...paths.map((path) => `*** @spec lending ${path}`), "mod LENDING is", "endm", ""].join("\n");

const NO_MODEL = "no model states this spec: write its model, or name the file with a reason under notModelled in spec-proof.json";

const checkedModel = (name: string, ...paths: string[]): Record<string, string> => ({
  [`specs/${name}/spec.maude`]: MODEL(...paths),
  [`specs/${name}/check.maude`]: CHECK("spec.maude"),
});

const LENDING_SPEC = { "specs/lending/spec.md": "" };

const MODELLED_LENDING = { ...LENDING_SPEC, ...checkedModel("lending", "spec.md") };

const LOANS_UNMODELLED = { ...MODELLED_LENDING, "specs/lending/loans.md": "" };

const DRAFT_LENDING = { ...LENDING_SPEC, "specs/lending/spec.maude": MODEL("spec.md") };

function project(files: Record<string, string>, config?: unknown): { root: string; folder: string } {
  const root = mkdtempSync(join(tmpdir(), "spec-proof-unmodelled-"));
  const written = config === undefined ? files : { ...files, "spec-proof.json": JSON.stringify(config) };

  Object.entries(written).forEach(([file, text]) => {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), text);
  });

  return { root, folder: join(root, "specs") };
}

const withConfig = (settings: Record<string, unknown>): Record<string, unknown> => ({ specs: "specs", imports: [], ...settings });

const leftOut = (entry: string, reason = "prose only"): Record<string, unknown> => withConfig({ notModelled: { [entry]: reason } });

const unmodelled = (folder: string, file: string, message = NO_MODEL) => ({ file: join(folder, file), line: 1, rule: "spec-without-model", message });

const unchecked = (folder: string, model: string): string => `${join(folder, model)} states this spec, but no check.maude loads that model`;

const wrongEntry = (root: string, message: string) => ({ file: join(root, "spec-proof.json"), line: 1, rule: "not-modelled", message });

const refusal = (root: string, message: string): Error => new Error(`${join(root, "spec-proof.json")}: ${message}`);

const NOT_REASONS = 'notModelled is of the form { "<file or folder/>": "<reason>" }';

describe("unmodelledSpecs", () => {
  it("reports lending/spec.md, which no .maude names, at line 1", () => {
    const { folder } = project(LENDING_SPEC);

    expect(unmodelledSpecs(folder)).toEqual([unmodelled(folder, "lending/spec.md")]);
  });

  it.each(["lending/late/fees/spec.md", "lending/imports/spec.md"])("reports %s, a spec below the folder", (file) => {
    const { folder } = project({ [`specs/${file}`]: "" });

    expect(unmodelledSpecs(folder)).toEqual([unmodelled(folder, file)]);
  });

  it.each([
    "lending/README.md",
    "lending/ReadMe.md",
    "README.md",
    "ReadMe.md",
    "imports/floor/spec.md",
    "node_modules/shelves/spec.md",
    "lending/node_modules/shelves/spec.md",
    "lending/notes.txt",
  ])("reports nothing for %s, which is not a spec", (file) => {
    const { folder } = project({ [`specs/${file}`]: "" });

    expect(unmodelledSpecs(folder)).toEqual([]);
  });

  it("reports overview.md, a spec directly in the folder", () => {
    const { folder } = project({ "specs/overview.md": "" });

    expect(unmodelledSpecs(folder)).toEqual([unmodelled(folder, "overview.md")]);
  });

  it("reports nothing when the top check.maude loads a top spec.maude that names overview.md", () => {
    const { folder } = project({ "specs/overview.md": "", "specs/spec.maude": MODEL("overview.md"), "specs/check.maude": CHECK("spec.maude") });

    expect(unmodelledSpecs(folder)).toEqual([]);
  });

  it("reports nothing when notModelled leaves out specs/overview.md with a reason", () => {
    const { folder } = project({ "specs/overview.md": "" }, leftOut("specs/overview.md"));

    expect(unmodelledSpecs(folder)).toEqual([]);
  });

  it("reports billing before lending, sorted by file", () => {
    const { folder } = project({ "specs/lending/spec.md": "", "specs/billing/spec.md": "" });

    expect(unmodelledSpecs(folder)).toEqual([unmodelled(folder, "billing/spec.md"), unmodelled(folder, "lending/spec.md")]);
  });

  it("reports a relative folder as it was given", () => {
    const folder = relative(process.cwd(), project(LENDING_SPEC).folder);

    expect(unmodelledSpecs(folder)).toEqual([unmodelled(folder, "lending/spec.md")]);
  });

  it.each(["spec.md", "spec.md#Late+fees,Loans", "./spec.md"])("reports nothing when a checked model names %s", (path) => {
    const { folder } = project({ ...MODELLED_LENDING, "specs/lending/spec.maude": MODEL(path) });

    expect(unmodelledSpecs(folder)).toEqual([]);
  });

  it("reports nothing when the model of billing names ../lending/spec.md", () => {
    const { folder } = project({ ...LENDING_SPEC, ...checkedModel("billing", "../lending/spec.md") });

    expect(unmodelledSpecs(folder)).toEqual([]);
  });

  it("reports loans.md beside a checked model that names only spec.md", () => {
    const { folder } = project(LOANS_UNMODELLED);

    expect(unmodelledSpecs(folder)).toEqual([unmodelled(folder, "lending/loans.md")]);
  });

  it("reports the spec.md of a folder with a check.maude and no @spec tag", () => {
    const { folder } = project({ ...LENDING_SPEC, ...checkedModel("lending") });

    expect(unmodelledSpecs(folder)).toEqual([unmodelled(folder, "lending/spec.md")]);
  });

  it("reports nothing when check.maude at the top loads lending/spec.maude", () => {
    const { folder } = project({ ...DRAFT_LENDING, "specs/check.maude": CHECK("lending/spec.maude") });

    expect(unmodelledSpecs(folder)).toEqual([]);
  });

  it("reports nothing when a checked spec.maude loads rules/deadlines.maude, which names ../spec.md", () => {
    const { folder } = project({
      ...LENDING_SPEC,
      "specs/lending/check.maude": CHECK("spec.maude"),
      "specs/lending/spec.maude": loads("rules/deadlines.maude"),
      "specs/lending/rules/deadlines.maude": MODEL("../spec.md"),
    });

    expect(unmodelledSpecs(folder)).toEqual([]);
  });

  it("reports nothing when the check.maude of billing loads ../lending/spec.maude", () => {
    const { folder } = project({ ...DRAFT_LENDING, "specs/billing/check.maude": CHECK("../lending/spec.maude") });

    expect(unmodelledSpecs(folder)).toEqual([]);
  });

  it.each([
    ["is empty", CHECK()],
    ["has load spec.maude only in a comment", "*** load spec.maude\n"],
  ])("reports that no check.maude loads spec.maude when the one beside it %s", (_, check) => {
    const { folder } = project({ ...DRAFT_LENDING, "specs/lending/check.maude": check });

    expect(unmodelledSpecs(folder)).toEqual([unmodelled(folder, "lending/spec.md", unchecked(folder, "lending/spec.maude"))]);
  });

  it.each(["imports", "node_modules"])("reports that no check.maude loads spec.maude when only one under %s/ does", (below) => {
    const { folder } = project({ ...DRAFT_LENDING, [`specs/${below}/check.maude`]: CHECK("../lending/spec.maude") });

    expect(unmodelledSpecs(folder)).toEqual([unmodelled(folder, "lending/spec.md", unchecked(folder, "lending/spec.maude"))]);
  });

  it("reports nothing when check.maude loads the missing spec-proof.maude beside spec.maude", () => {
    const { folder } = project({ ...MODELLED_LENDING, "specs/lending/check.maude": CHECK("spec-proof.maude", "spec.maude") });

    expect(unmodelledSpecs(folder)).toEqual([]);
  });

  it("reports nothing when a checked spec.maude and words.maude load each other", () => {
    const { folder } = project({
      ...MODELLED_LENDING,
      "specs/lending/spec.maude": `${loads("words.maude")}${MODEL("spec.md")}`,
      "specs/lending/words.maude": loads("spec.maude"),
    });

    expect(unmodelledSpecs(folder)).toEqual([]);
  });

  it("reports nothing for examples/library, whose one check.maude loads both models", () => {
    expect(unmodelledSpecs("examples/library")).toEqual([]);
  });

  it("reports that no check.maude loads the model of billing, though lending has a check.maude", () => {
    const { folder } = project({ ...LENDING_SPEC, "specs/lending/check.maude": CHECK(), "specs/billing/spec.maude": MODEL("../lending/spec.md") });

    expect(unmodelledSpecs(folder)).toEqual([unmodelled(folder, "lending/spec.md", unchecked(folder, "billing/spec.maude"))]);
  });

  it("names the model of billing, first by path, when the unchecked models of billing and lending name lending/spec.md", () => {
    const { folder } = project({ ...DRAFT_LENDING, "specs/billing/spec.maude": MODEL("../lending/spec.md") });

    expect(unmodelledSpecs(folder)).toEqual([unmodelled(folder, "lending/spec.md", unchecked(folder, "billing/spec.maude"))]);
  });

  it("reports nothing when one of two models naming spec.md is checked", () => {
    const { folder } = project({ ...MODELLED_LENDING, "specs/billing/spec.maude": MODEL("../lending/spec.md") });

    expect(unmodelledSpecs(folder)).toEqual([]);
  });

  it("reports spec.md when spec-proof.json sets neither everySpecModelled nor notModelled", () => {
    const { folder } = project(LENDING_SPEC, withConfig({}));

    expect(unmodelledSpecs(folder)).toEqual([unmodelled(folder, "lending/spec.md")]);
  });

  it("reports spec.md when everySpecModelled is true", () => {
    const { folder } = project(LENDING_SPEC, withConfig({ everySpecModelled: true }));

    expect(unmodelledSpecs(folder)).toEqual([unmodelled(folder, "lending/spec.md")]);
  });

  it("reports nothing when everySpecModelled is false, not even a blank reason", () => {
    const { folder } = project(LENDING_SPEC, withConfig({ everySpecModelled: false, notModelled: { "specs/gone.md": "" } }));

    expect(unmodelledSpecs(folder)).toEqual([]);
  });

  it.each(["specs/lending/spec.md", "specs/lending/", "specs/"])("reports nothing when notModelled leaves out %s with a reason", (path) => {
    const { folder } = project(LENDING_SPEC, leftOut(path));

    expect(unmodelledSpecs(folder)).toEqual([]);
  });

  it("reads spec-proof.json of the root when asked about the folder specs/lending below specs", () => {
    const { folder } = project({ "specs/lending/late/spec.md": "" }, leftOut("specs/lending/late/spec.md"));

    expect(unmodelledSpecs(join(folder, "lending"))).toEqual([]);
  });

  it("reports nothing for a folder entry over a modelled and an unmodelled spec", () => {
    const { folder } = project(LOANS_UNMODELLED, leftOut("specs/lending/"));

    expect(unmodelledSpecs(folder)).toEqual([]);
  });

  it("reports nothing for an entry over a spec whose model no check.maude loads", () => {
    const { folder } = project(DRAFT_LENDING, leftOut("specs/lending/spec.md", "still a draft"));

    expect(unmodelledSpecs(folder)).toEqual([]);
  });

  it.each(["", "   "])('reports the reason "%s" as none, and still reports the spec', (reason) => {
    const { root, folder } = project(LENDING_SPEC, leftOut("specs/lending/spec.md", reason));

    expect(unmodelledSpecs(folder)).toEqual([
      wrongEntry(root, 'notModelled "specs/lending/spec.md" gives no reason'),
      unmodelled(folder, "lending/spec.md"),
    ]);
  });

  it.each(["specs/lending/gone.md", "specs", "specs/lend/", "specs/lending", "specs/lending/README.md", "specs/README.md", "specs/imports/"])(
    "reports that notModelled %s names no spec",
    (path) => {
      const { root, folder } = project(
        { ...MODELLED_LENDING, "specs/lending/README.md": "", "specs/README.md": "", "specs/imports/floor/spec.md": "" },
        leftOut(path),
      );

      expect(unmodelledSpecs(folder)).toEqual([wrongEntry(root, `notModelled "${path}" names no spec`)]);
    },
  );

  it.each(["specs/lending/spec.md", "specs/lending/"])("reports that notModelled %s is no longer needed once a model states it", (path) => {
    const { root, folder } = project(MODELLED_LENDING, leftOut(path));

    expect(unmodelledSpecs(folder)).toEqual([wrongEntry(root, `notModelled "${path}" is no longer needed: a model states it`)]);
  });

  it.each(["docs/gone.md", "specs-old/spec.md"])("reports nothing for the entry %s, outside the checked folder", (path) => {
    const { folder } = project(MODELLED_LENDING, leftOut(path));

    expect(unmodelledSpecs(folder)).toEqual([]);
  });

  it.each(["false", 0, null])("refuses everySpecModelled %j", (everySpecModelled) => {
    const { root, folder } = project(LENDING_SPEC, withConfig({ everySpecModelled }));

    expect(() => unmodelledSpecs(folder)).toThrow(refusal(root, "everySpecModelled is true or false"));
  });

  it.each([["specs/lending/"], [["specs/lending/"]], [null], [{ "specs/lending/": true }], [{ "specs/lending/": null }]])("refuses notModelled %j", (notModelled) => {
    const { root, folder } = project(LENDING_SPEC, withConfig({ notModelled }));

    expect(() => unmodelledSpecs(folder)).toThrow(refusal(root, NOT_REASONS));
  });

  it("refuses the notModelled string specs/lending/ although everySpecModelled is false", () => {
    const { root, folder } = project(LENDING_SPEC, withConfig({ everySpecModelled: false, notModelled: "specs/lending/" }));

    expect(() => unmodelledSpecs(folder)).toThrow(refusal(root, NOT_REASONS));
  });

  it.each([
    ["specs", { imports: [], everySpecModelled: false }],
    ["imports", { specs: "specs", everySpecModelled: false }],
  ])("refuses a spec-proof.json without %s", (_, settings) => {
    const { root, folder } = project(LENDING_SPEC, settings);

    expect(() => unmodelledSpecs(folder)).toThrow(
      new Error(`${join(root, "spec-proof.json")} is not JSON of the form { "specs": "<folder>", "imports": ["<package>", ...] }`),
    );
  });

  it("reports that notModelled docs/gone.md names no spec when the project root is the checked folder", () => {
    const { root } = project(MODELLED_LENDING, leftOut("docs/gone.md"));

    expect(unmodelledSpecs(root)).toEqual([wrongEntry(root, 'notModelled "docs/gone.md" names no spec')]);
  });
});

describe("readConfig", () => {
  it("reads only specs and imports beside everySpecModelled and notModelled", () => {
    const { root } = project({}, withConfig({ everySpecModelled: false, notModelled: { "specs/lending/": "prose only" } }));

    expect(readConfig(root)).toEqual({ specs: "specs", imports: [] });
  });
});

describe("lintFiles", () => {
  it("reports no spec-without-model for the model of billing beside an unmodelled lending/spec.md", () => {
    const { folder } = project({ ...LENDING_SPEC, "specs/billing/spec.maude": MODEL() });

    expect(lintFiles([join(folder, "billing/spec.maude")]).filter(({ rule }) => rule === "spec-without-model")).toEqual([]);
  });
});

const cli = (...parameters: string[]) => spawnSync("npx", ["tsx", "src/cli.ts", "index", ...parameters], { encoding: "utf8" });

const ran = ({ status, stdout, stderr }: ReturnType<typeof cli>) => ({ status, stdout, stderr });

const staleLine = (folder: string, file: string): string => `${file}:1  stale-index  the models under this folder changed: run spec-proof index ${folder}\n`;

describe("spec-proof index", () => {
  it("prints the unmodelled loans.md and exits 1 with --check over current indexes", () => {
    const { folder } = project(LOANS_UNMODELLED);

    writeIndex(folder);

    expect(ran(cli("--check", folder))).toEqual({ status: 1, stdout: `${join(folder, "lending/loans.md")}:1  spec-without-model  ${NO_MODEL}\n`, stderr: "" });
  });

  it("prints the two stale indexes before the unmodelled loans.md with --check", () => {
    const { folder } = project(LOANS_UNMODELLED);
    const stdout = [
      staleLine(folder, indexFile(folder)),
      staleLine(folder, exportsFile(folder)),
      `${join(folder, "lending/loans.md")}:1  spec-without-model  ${NO_MODEL}\n`,
    ].join("");

    expect(ran(cli("--check", folder))).toEqual({ status: 1, stdout, stderr: "" });
  });

  it("refuses everySpecModelled 0 with --check and exits 2", () => {
    const { root, folder } = project(MODELLED_LENDING, withConfig({ everySpecModelled: 0 }));

    writeIndex(folder);

    expect(ran(cli("--check", folder))).toEqual({ status: 2, stdout: "", stderr: `${join(root, "spec-proof.json")}: everySpecModelled is true or false\n` });
  });

  it("prints nothing and exits 0 with --check when everySpecModelled is false", () => {
    const { folder } = project(LOANS_UNMODELLED, withConfig({ everySpecModelled: false }));

    writeIndex(folder);

    expect(ran(cli("--check", folder))).toEqual({ status: 0, stdout: "", stderr: "" });
  });

  it("writes all.maude and exits 0 without --check beside the unmodelled loans.md", () => {
    const { folder } = project(LOANS_UNMODELLED);

    expect(ran(cli(folder))).toEqual({ status: 0, stdout: `${indexFile(folder)} loads 1 models\n`, stderr: "" });
  });
});
