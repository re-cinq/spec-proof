import { describe, expect, it } from "vitest";
import type { ReplayRecord } from "./replay-record.js";
import { replayedReport } from "./replayed-report.js";

const LIGHTS = { label: "lights", file: "porch.maude", line: 7, statements: ["porch:P1"] };
const MENDS = { label: "mends", file: "porch.maude", line: 9, statements: [] };

function record(module: string, { replayed = [], facts = [], leftOut = {} }: { replayed?: string[]; facts?: string[]; leftOut?: Partial<ReplayRecord["leftOut"]> } = {}): ReplayRecord {
  return { module, replayed, facts, leftOut: { facts: {}, rules: {}, forbiddenCalls: {}, ...leftOut } };
}

const NOTHING = { rules: 0, replayed: [], unexplained: [], leftOutEverywhere: [], coveredElsewhere: [], forbiddenCalls: [] };

describe("replayedReport", () => {
  it("counts lights once as replayed when two records replay it, and drops the label glows that no model given has", () => {
    const records = [record("FRONT", { replayed: ["lights", "glows"] }), record("BACK", { replayed: ["lights"] })];

    expect(replayedReport([LIGHTS], records)).toEqual({ ...NOTHING, rules: 1, replayed: ["lights"] });
  });

  it("calls mends unexplained, with its place, when no record replays it or leaves it out", () => {
    expect(replayedReport([LIGHTS, MENDS], [record("FRONT", { replayed: ["lights"] })])).toEqual({ ...NOTHING, rules: 2, replayed: ["lights"], unexplained: [MENDS] });
  });

  it("lists the rule dims and the fact glow, sorted by name, as left out everywhere when no record replays or compares them", () => {
    const records = [record("FRONT", { leftOut: { facts: { glow: "nobody looks" } } }), record("BACK", { leftOut: { rules: { dims: "a dimmer does it" } } })];
    const dims = { ...MENDS, label: "dims" };

    expect(replayedReport([dims], records)).toEqual({
      ...NOTHING,
      rules: 1,
      leftOutEverywhere: [
        { kind: "rule", name: "dims", reasons: [{ module: "BACK", why: "a dimmer does it" }] },
        { kind: "fact", name: "glow", reasons: [{ module: "FRONT", why: "nobody looks" }] },
      ],
    });
  });

  it("lists lights and the fact lamp as covered elsewhere when FRONT leaves them out and BACK replays and compares them", () => {
    const records = [
      record("FRONT", { leftOut: { facts: { lamp: "no reader" }, rules: { lights: "no switch" } } }),
      record("BACK", { replayed: ["lights"], facts: ["lamp"] }),
    ];

    expect(replayedReport([LIGHTS], records)).toEqual({
      ...NOTHING,
      rules: 1,
      replayed: ["lights"],
      coveredElsewhere: [
        { kind: "fact", name: "lamp", reasons: [{ module: "FRONT", why: "no reader" }] },
        { kind: "rule", name: "lights", reasons: [{ module: "FRONT", why: "no switch" }] },
      ],
    });
  });

  it("leaves out of both lists the rule dims that no model given has", () => {
    expect(replayedReport([], [record("FRONT", { leftOut: { rules: { dims: "a dimmer does it" } } })])).toEqual(NOTHING);
  });

  it("lists one reason once when FRONT runs twice with it, and keeps the reason of BACK beside it", () => {
    const front = record("FRONT", { leftOut: { rules: { mends: "by hand" } } });
    const back = record("BACK", { leftOut: { rules: { mends: "by hand" } } });

    expect(replayedReport([MENDS], [back, front, front])).toMatchObject({
      leftOutEverywhere: [
        {
          kind: "rule",
          name: "mends",
          reasons: [
            { module: "BACK", why: "by hand" },
            { module: "FRONT", why: "by hand" },
          ],
        },
      ],
    });
  });

  it("lists the forbidden calls not tried for lights and mends, sorted by name, each reason once", () => {
    const front = record("FRONT", { replayed: ["lights", "mends"], leftOut: { forbiddenCalls: { mends: "idempotent", lights: "no harm" } } });

    expect(replayedReport([LIGHTS, MENDS], [front, front])).toMatchObject({
      forbiddenCalls: [
        { name: "lights", reasons: [{ module: "FRONT", why: "no harm" }] },
        { name: "mends", reasons: [{ module: "FRONT", why: "idempotent" }] },
      ],
    });
  });
});
