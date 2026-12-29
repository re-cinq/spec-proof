import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { lintFiles } from "./lint.js";

const PART = "staged-questions";

describe("file kinds through lintFiles", () => {
  const folderWith = (files: Record<string, string>): string => {
    const folder = mkdtempSync(join(tmpdir(), "spec-proof-kinds-"));

    Object.entries(files).forEach(([name, text]) => writeFileSync(join(folder, name), text));

    return folder;
  };
  const wordsFile = ["*** The words.", "mod STAGED-QUESTIONS-WORDS is", "  including STAGED-QUESTIONS .", '  eq say(door(true)) = "The door is open." .', "endm", ""].join("\n");
  const partText = ["*** The part.", "mod STAGED-QUESTIONS is", "  op door : Bool -> Fact [ctor] .", "endm", ""].join("\n");

  it("finds no kind-partner in a words file linted alone while its part is on disk beside it", () => {
    const folder = folderWith({ [`${PART}.maude`]: partText, [`${PART}.words.maude`]: wordsFile });

    expect(lintFiles([join(folder, `${PART}.words.maude`)]).filter(({ rule }) => rule === "kind-partner")).toEqual([]);
  });

  it("reports a words file linted alone with no part on disk", () => {
    const folder = folderWith({ [`${PART}.words.maude`]: wordsFile });

    expect(lintFiles([join(folder, `${PART}.words.maude`)]).filter(({ rule }) => rule === "kind-partner").map(({ line }) => line)).toEqual([1]);
  });
});
