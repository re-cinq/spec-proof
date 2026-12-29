import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { lintFiles, lintSources } from "./lint.js";
import { parseMaude } from "./parse-maude.js";

const inModule = (...body: string[]): string => ["*** A model.", "fmod WORDS is", ...body.map((line) => `  ${line}`), "endfm", ""].join("\n");

const rulesFor = (rule: string, files: Record<string, string>) =>
  lintSources(Object.entries(files).map(([file, text]) => parseMaude(file, text))).filter((found) => found.rule === rule);

describe("a constant spelled Sort.value is one name", () => {
  it("reports ABC unused when only ABC.zed is written in the module", () => {
    expect(
      rulesFor("unused-variable", {
        "a.maude": inModule("var ABC : Nat .", "op ABC.zed : -> Nat [ctor] .", "op keep : -> Nat .", "eq keep = ABC.zed ."),
      }).map(({ message }) => message),
    ).toEqual(["ABC is declared and never used"]);
  });

  it("reports the whole name Outcome.success as a word of the shared vocabulary declared privately", () => {
    expect(
      rulesFor("private-word", {
        "specs/vocabulary/words.maude": inModule("op Outcome.success : -> Outcome [ctor] ."),
        "specs/a/spec.maude": inModule("op Outcome.success : -> Outcome [ctor] ."),
      }).map(({ message }) => message),
    ).toEqual([
      "Outcome.success is a word of the shared vocabulary (specs/vocabulary/words.maude:3): use that one, or name a different thing differently",
    ]);
  });

  it("reports Outcome.success once as declared twice in one module", () => {
    expect(
      rulesFor("duplicate-operator", {
        "a.maude": inModule("op Outcome.success : -> Outcome [ctor] .", "op Outcome.success : -> Outcome [ctor] ."),
      }).map(({ message }) => message),
    ).toEqual(["the operator Outcome.success :  is declared twice, as at a.maude:3"]);
  });

  it("reports Outcome.success of a closed kind with no called equation under its whole name", () => {
    const folder = mkdtempSync(join(tmpdir(), "dotted-"));
    mkdirSync(join(folder, "vocabulary"));
    writeFileSync(join(folder, "vocabulary", "subjects.json"), JSON.stringify({ outcomes: { sort: "Outcome", names: ["worked"] } }));
    const words = join(folder, "vocabulary", "words.maude");

    writeFileSync(words, inModule("op Outcome.success : -> Outcome [ctor] ."));

    expect(
      lintFiles([words], undefined, join(folder, "vocabulary", "subjects.json"))
        .filter(({ rule }) => rule === "unregistered-name")
        .map(({ message }) => message.split(" is of")[0]),
    ).toEqual(["Outcome.success"]);
  });
});
