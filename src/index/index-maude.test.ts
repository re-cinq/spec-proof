import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { runMaude } from "../maude/run-maude.js";
import { indexFile, writeIndex } from "./index-folder.js";

function twoModels(): string {
  const folder = mkdtempSync(join(tmpdir(), "spec-proof-index-maude-"));

  mkdirSync(join(folder, "one"));
  mkdirSync(join(folder, "two"));
  writeFileSync(join(folder, "one", "part.maude"), ["*** The part.", "fmod ONE-PART is", "  protecting NAT .", "  op one : -> Nat .", "  eq one = 1 .", "endfm", ""].join("\n"));
  writeFileSync(
    join(folder, "one", "check.maude"),
    ["*** One.", "load spec-proof.maude", "load part.maude", "fmod ONE-CHECK is", "  protecting ONE-PART .", "  op checked : -> Nat .", "  eq checked = one + 1 .", "endfm", ""].join("\n"),
  );
  writeFileSync(
    join(folder, "two", "check.maude"),
    ["*** Two.", "load spec-proof.maude", "load ../one/part.maude", "fmod TWO-CHECK is", "  protecting ONE-PART .", "  op checked : -> Nat .", "  eq checked = one + 2 .", "endfm", ""].join("\n"),
  );

  return folder;
}

describe("the index of two models, the second loading a part of the first", () => {
  it("loads under Maude with no warning and reduces checked in both check modules", () => {
    const folder = twoModels();

    writeIndex(folder);
    const { answers, complaints } = runMaude(indexFile(folder), ["red in ONE-CHECK : checked .", "red in TWO-CHECK : checked ."]);

    expect({ complaints, results: answers.map((answer) => /result \w+: (\d+)/.exec(answer)?.[1]) }).toEqual({ complaints: [], results: ["2", "3"] });
  });
});
