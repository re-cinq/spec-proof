import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { assemble, placeReference } from "./assemble.js";
import { loadPair, specText } from "./corpus.js";
import { score } from "./score.js";
import { selftest, shortfalls } from "./selftest.js";

const pair = loadPair("src/eval/fixtures/pair");

function scoredWith(variant: string, reference: string | null) {
  const folder = mkdtempSync(join(tmpdir(), "spec-proof-score-"));
  const work = assemble(pair, variant, folder);

  if (reference) {
    placeReference(pair, reference, work);
  }
  const scored = score(pair, variant, work);

  rmSync(folder, { recursive: true });

  return scored;
}

describe("specText", () => {
  it("replaces the door's locking statement with the lock-open mutant's line", () => {
    expect(specText(pair, "lock-open").split("\n")[3]).toBe("- Someone locks a door, open or shut.");
  });

  it("refuses the variant lock-twice, which the pair does not have", () => {
    expect(() => specText(pair, "lock-twice")).toThrow(new Error("pair has no variant lock-twice"));
  });
});

describe("score", () => {
  it("scores the original's reference valid, not empty, with 3 statements, 1 skip and no finding", () => {
    expect(scoredWith("original", "original")).toMatchObject({
      valid: true,
      notEmpty: true,
      found: null,
      findings: [],
      falseAlarms: [],
      statements: 3,
      skipped: 1,
      problems: [],
    });
  });

  it("finds the lock-open mutant through hall:H2, the older statement it breaks, with no false alarm", () => {
    expect(scoredWith("lock-open", "lock-open")).toMatchObject({
      valid: true,
      found: true,
      findings: [{ verdict: "breaks", subject: "hall:H2", hashes: ["d55f648e"] }],
      falseAlarms: [],
    });
  });

  it("scores the original's model against the mutated spec not valid: its link to the reworded line is stale", () => {
    expect(scoredWith("lock-open", "original")).toMatchObject({ valid: false, found: false });
  });

  it("scores a converter that wrote nothing as not valid, saying so", () => {
    expect(scoredWith("original", null)).toMatchObject({
      valid: false,
      notEmpty: false,
      problems: ["the converter wrote no spec.maude or no check.maude"],
    });
  });
});

describe("selftest", () => {
  it("finds no shortfall in either reference of the fixture pair", () => {
    expect(selftest(pair).map((scored) => [scored.variant, shortfalls(scored)])).toEqual([
      ["original", []],
      ["lock-open", []],
    ]);
  });
});
