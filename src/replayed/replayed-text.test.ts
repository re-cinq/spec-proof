import { describe, expect, it } from "vitest";
import { replayedText } from "./replayed-text.js";

const NOTHING = { rules: 2, replayed: ["lights", "mends"], unexplained: [], leftOutEverywhere: [], coveredElsewhere: [], forbiddenCalls: [] };
const MENDS = { label: "mends", file: "/project/porch/spec.maude", line: 9, statements: ["porch:P3", "porch:P4"] };
const DIMS = { label: "dims", file: "/project/porch/spec.maude", line: 12, statements: [] };

describe("replayedText for the folder /project", () => {
  it("tells only the counts, 2 of 2 rules replayed, when there is nothing else to say", () => {
    expect(replayedText(NOTHING, "/project")).toEqual(["2 of 2 rules replayed, 0 left out with a reason, 0 unexplained"]);
  });

  it("heads 1 unexplained rule in the singular, with its statements joined by a space", () => {
    expect(replayedText({ ...NOTHING, replayed: ["lights"], unexplained: [MENDS] }, "/project")).toEqual([
      "1 rule is replayed by no test, and no test says why:",
      "  porch/spec.maude:9  mends  porch:P3 porch:P4",
      "1 of 2 rules replayed, 0 left out with a reason, 1 unexplained",
    ]);
  });

  it("heads 2 unexplained rules in the plural, with no trailing space after dims, which has no statement", () => {
    expect(replayedText({ ...NOTHING, replayed: [], unexplained: [MENDS, DIMS] }, "/project")).toEqual([
      "2 rules are replayed by no test, and no test says why:",
      "  porch/spec.maude:9  mends  porch:P3 porch:P4",
      "  porch/spec.maude:12  dims",
      "0 of 2 rules replayed, 0 left out with a reason, 2 unexplained",
    ]);
  });

  it("tells the three blocks of reasons in order, one line per reason, and counts the 1 rule but not the fact as left out", () => {
    const report = {
      ...NOTHING,
      rules: 3,
      leftOutEverywhere: [
        {
          kind: "rule" as const,
          name: "dims",
          reasons: [
            { module: "BACK", why: "a dimmer does it" },
            { module: "FRONT", why: "no dimmer" },
          ],
        },
        { kind: "fact" as const, name: "glow", reasons: [{ module: "FRONT", why: "nobody looks" }] },
      ],
      coveredElsewhere: [{ kind: "rule" as const, name: "lights", reasons: [{ module: "FRONT", why: "no switch" }] }],
      forbiddenCalls: [{ name: "mends", reasons: [{ module: "FRONT", why: "idempotent" }] }],
    };

    expect(replayedText(report, "/project")).toEqual([
      "Left out by every test that meets it:",
      "  rule dims  BACK: a dimmer does it",
      "  rule dims  FRONT: no dimmer",
      "  fact glow  FRONT: nobody looks",
      "Left out by one test and covered by another:",
      "  rule lights  FRONT: no switch",
      "Forbidden calls that are not tried:",
      "  mends  FRONT: idempotent",
      "2 of 3 rules replayed, 1 left out with a reason, 0 unexplained",
    ]);
  });
});
