import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import { lintFiles } from "./lint.js";
import { joinRegisters, type SubjectRegister } from "./subject-rules.js";

const ROUTES = { pattern: "^(GET|POST) /", names: ["POST /events"] };

const FLOOR = {
  "spec-proof.json": JSON.stringify({ specs: "specs", imports: ["/repositories/floor#v1.0.0"] }),
  "specs/imports/all.maude": "load floor/specs/runs/spec.maude\n",
  "specs/imports/floor/import.json": JSON.stringify({ git: "/repositories/floor", ref: "v1.0.0", commit: "3f9c2ab" }),
  "specs/imports/floor/specs/vocabulary/floor.maude": ["fmod FLOOR-WORDS is", "  sort Run .", "  op run : Run -> Fact [ctor] .", "endfm", ""].join("\n"),
  "specs/imports/floor/specs/vocabulary/subjects.json": JSON.stringify({ routes: ROUTES }),
  "specs/imports/floor/specs/runs/spec.maude": [
    "*** The runs of the floor.",
    "mod RUNS is",
    "  vars SOUP : Soup .",
    '  eq holds("runs:R1", SOUP) = true .',
    "endm",
    "",
  ].join("\n"),
};

function project(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "spec-proof-lint-imports-"));

  Object.entries({ ...FLOOR, ...files }).forEach(([file, text]) => {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), text);
  });

  return root;
}

const model = (...body: string[]): string => ["*** A model of the project.", "mod MODEL is", ...body.map((line) => `  ${line}`), "endm", ""].join("\n");

const found = (root: string, file: string) => lintFiles([join(root, file)]).map(({ file: where, rule }) => ({ file: where.replace(`${root}/`, ""), rule }));

describe("lint of a project that imports the models of floor", () => {
  it("reports the project's own op run as a private-word, and nothing located in a file of floor", () => {
    const root = project({
      "specs/review/spec.maude": model("sort Review .", "vars REVIEW : Review .", "op run : Review -> Fact [ctor] .", 'eq say(run(REVIEW)) = "A review runs." .'),
    });

    expect(found(root, "specs/review/spec.maude")).toEqual([{ file: "specs/review/spec.maude", rule: "private-word" }]);
  });

  it("reports the project's rule labelled run-settles, a label a rule of floor has too, and nothing when the file of floor is linted with it", () => {
    const root = project({
      "specs/imports/floor/specs/runs/walk.maude": model("vars SOUP : Soup .", "rl [run-settles] : { SOUP } => { SOUP } ."),
      "specs/review/spec.maude": model("vars SOUP : Soup .", "rl [run-settles] : { SOUP } => { SOUP } ."),
    });
    const files = [join(root, "specs/review/spec.maude"), join(root, "specs/imports/floor/specs/runs/walk.maude")];

    expect(lintFiles(files).filter(({ rule }) => rule === "duplicate-label").map(({ file }) => file)).toEqual([join(root, "specs/review/spec.maude")]);
    expect(lintFiles(files).filter(({ file }) => file.includes("/specs/imports/"))).toEqual([]);
  });

  it("still reports the private-word when a file outside the project, the kernel's soup.maude, is named first", () => {
    const root = project({
      "specs/review/spec.maude": model("sort Review .", "vars REVIEW : Review .", "op run : Review -> Fact [ctor] .", 'eq say(run(REVIEW)) = "A review runs." .'),
    });

    expect(lintFiles(["kernel/soup.maude", join(root, "specs/review/spec.maude")]).map(({ rule }) => rule)).toContain("private-word");
  });

  it("accepts a saying about POST /events, a route only the register of floor has", () => {
    const root = project({
      "specs/vocabulary/subjects.json": JSON.stringify({ routes: { pattern: "^(GET|POST) /", names: ["GET /plans"] } }),
      "specs/vocabulary/words.maude": ["*** The words of the project.", "fmod WORDS is", "  sort Plan .", "endfm", ""].join("\n"),
      "specs/review/spec.maude": model("vars SOUP : Soup .", 'eq reviewSaid(SOUP) = answers("review:R1", "POST /events", "status", "202") .'),
    });

    expect(lintFiles([join(root, "specs/vocabulary/words.maude"), join(root, "specs/review/spec.maude")]).map(({ rule }) => rule)).not.toContain(
      "unregistered-subject",
    );
  });

  it("reports a project statement named runs:R9 as an import-clash with the spec runs of floor", () => {
    const root = project({ "specs/runs/spec.maude": model("vars SOUP : Soup .", 'eq holds("runs:R9", SOUP) = true .') });

    expect(lintFiles([join(root, "specs/runs/spec.maude")]).filter(({ rule }) => rule === "import-clash")).toEqual([
      {
        file: join(root, "specs/runs/spec.maude"),
        line: 4,
        rule: "import-clash",
        message: `runs is also the name of an imported spec (${join(root, "specs/imports/floor/specs/runs/spec.maude")}): rename this spec, so a report can tell whose statement it names`,
      },
    ]);
  });
});

describe("lint of a project whose two imports clash", () => {
  it("reports the rule run-settles that engine and floor both label, on spec-proof.json, as an import-clash", () => {
    const rule = model("vars SOUP : Soup .", "rl [run-settles] : { SOUP } => { SOUP } .");
    const root = project({
      "spec-proof.json": JSON.stringify({ specs: "specs", imports: ["/repositories/floor#v1.0.0", "/repositories/engine#v1.0.0"] }),
      "specs/imports/engine/import.json": JSON.stringify({ git: "/repositories/engine", ref: "v1.0.0", commit: "8a1d4c2" }),
      "specs/imports/engine/specs/walk/spec.maude": model("vars REST : Soup .", "rl [run-settles] : { REST } => { REST } ."),
      "specs/imports/floor/specs/runs/walk.maude": rule,
      "specs/review/spec.maude": model("sort Review ."),
    });

    expect(lintFiles([join(root, "specs/review/spec.maude")]).filter(({ rule: name }) => name === "import-clash")).toEqual([
      {
        file: join(root, "spec-proof.json"),
        line: 1,
        rule: "import-clash",
        message: expect.stringMatching(
          new RegExp(`^two imports clash at ${join(root, "specs/imports/floor/specs/runs/walk.maude")}:4 \\(duplicate-label\\): `),
        ) as string,
      },
    ]);
  });

  it("reports the clash over bar though the same line of floor already has a finding of that rule over foo", () => {
    const words = (...body: string[]): string => ["*** Words.", "fmod WORDS is", ...body.map((line) => `  ${line}`), "endfm", ""].join("\n");
    const root = project({
      "spec-proof.json": JSON.stringify({ specs: "specs", imports: ["/repositories/floor#v1.0.0", "/repositories/engine#v1.0.0"] }),
      "specs/imports/engine/import.json": JSON.stringify({ git: "/repositories/engine", ref: "v1.0.0", commit: "8a1d4c2" }),
      "specs/imports/engine/specs/walk/spec.maude": words("sort Step .", "op bar : -> Step ."),
      "specs/imports/floor/specs/runs/first.maude": words("sort Value .", "op foo : -> Value ."),
      "specs/imports/floor/specs/runs/second.maude": words("sort Value .", "ops foo bar : -> Value ."),
      "specs/review/spec.maude": model("sort Review ."),
    });
    const clashes = lintFiles([join(root, "specs/review/spec.maude")]).filter(({ rule }) => rule === "import-clash");

    expect(clashes.map(({ message }) => /\(([a-z-]+)\): .*\bbar\b/.exec(message)?.[1])).toContain("duplicate-operator");
  });

  it("reports no import-clash for the label floor already uses twice itself, when engine, read first, uses it too", () => {
    const rule = (variable: string): string => model(`vars ${variable} : Soup .`, `rl [run-settles] : { ${variable} } => { ${variable} } .`);
    const root = project({
      "spec-proof.json": JSON.stringify({ specs: "specs", imports: ["/repositories/floor#v1.0.0", "/repositories/engine#v1.0.0"] }),
      "specs/imports/engine/import.json": JSON.stringify({ git: "/repositories/engine", ref: "v1.0.0", commit: "8a1d4c2" }),
      "specs/imports/engine/specs/walk/spec.maude": rule("REST"),
      "specs/imports/floor/specs/runs/first.maude": rule("SOUP"),
      "specs/imports/floor/specs/runs/second.maude": rule("OTHER"),
      "specs/review/spec.maude": model("sort Review ."),
    });
    const clashes = lintFiles([join(root, "specs/review/spec.maude")]).filter(({ rule: name }) => name === "import-clash");

    expect(clashes.filter(({ message }) => message.includes("second.maude:4 (duplicate-label)"))).toEqual([]);
  });

  it("reports no import-clash for one import whose own file has something to fix", () => {
    const root = project({
      "specs/imports/floor/specs/runs/walk.maude": "mod WALK is\nendm\n",
      "specs/review/spec.maude": model("sort Review ."),
    });

    expect(lintFiles([join(root, "specs/review/spec.maude")]).map(({ rule }) => rule)).not.toContain("import-clash");
  });
});

describe("joinRegisters", () => {
  const register = (file: string, names: string[], pattern = /^(GET|POST) \//): SubjectRegister => ({ file, kinds: [{ kind: "routes", pattern, names }] });

  it("gives routes the names GET /plans and POST /events of both registers", () => {
    expect(joinRegisters([register("own.json", ["GET /plans"]), register("floor.json", ["POST /events", "GET /plans"])])?.kinds).toEqual([
      { kind: "routes", pattern: /^(GET|POST) \//, names: ["GET /plans", "POST /events"] },
    ]);
  });

  it("refuses two registers with another pattern for routes", () => {
    expect(() => joinRegisters([register("own.json", []), register("floor.json", [], /^GET \//)])).toThrow(
      new Error("own.json and floor.json disagree on the pattern or the sort of routes"),
    );
  });

  it("is no register when there is none", () => {
    expect(joinRegisters([])).toBeUndefined();
  });
});
