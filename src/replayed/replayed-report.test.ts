import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import type { ReplayRecord } from "./replay-record.js";
import { replayedReport, type GivenFact, type GivenRule } from "./replayed-report.js";
import { replayedText } from "./replayed-text.js";

const LIGHTS = { label: "lights", file: "porch.maude", line: 7, statements: ["porch:P1"] };
const MENDS = { label: "mends", file: "porch.maude", line: 9, statements: [] };

const PORCH_FILES = [resolve("porch.maude")];
const SHED_FILES = [resolve("shed.maude")];

function record(module: string, { replayed = [], facts = [], leftOut = {}, files = PORCH_FILES }: { replayed?: string[]; facts?: string[]; leftOut?: Partial<ReplayRecord["leftOut"]>; files?: string[] } = {}): ReplayRecord {
  return { module, files, replayed, facts, leftOut: { facts: {}, rules: {}, forbiddenCalls: {}, ...leftOut } };
}

const LAMP = { name: "lamp", file: "porch.maude", line: 3, statements: [] };
const GLOW = { name: "glow", file: "porch.maude", line: 4, statements: [] };

const NOTHING = { rules: 0, replayed: [], unexplained: [], facts: 0, compared: [], unexplainedFacts: [], leftOutEverywhere: [], coveredElsewhere: [], forbiddenCalls: [] };

const given = (rules: GivenRule[], facts: GivenFact[] = []): { rules: GivenRule[]; facts: GivenFact[] } => ({ rules, facts });

describe("replayedReport", () => {
  it("counts lights once as replayed when two records replay it, and drops the label glows that no model given has", () => {
    const records = [record("FRONT", { replayed: ["lights", "glows"] }), record("BACK", { replayed: ["lights"] })];

    expect(replayedReport(given([LIGHTS]), records)).toEqual({ ...NOTHING, rules: 1, replayed: ["lights"] });
  });

  it("calls mends unexplained, with its place, when no record replays it or leaves it out", () => {
    expect(replayedReport(given([LIGHTS, MENDS]), [record("FRONT", { replayed: ["lights"] })])).toEqual({ ...NOTHING, rules: 2, replayed: ["lights"], unexplained: [MENDS] });
  });

  it("lists the rule dims and the fact glow, sorted by name, as left out everywhere when no record replays or compares them", () => {
    const records = [record("FRONT", { leftOut: { facts: { glow: "nobody looks" } } }), record("BACK", { leftOut: { rules: { dims: "a dimmer does it" } } })];
    const dims = { ...MENDS, label: "dims" };

    expect(replayedReport(given([dims], [GLOW]), records)).toEqual({
      ...NOTHING,
      rules: 1,
      facts: 1,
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

    expect(replayedReport(given([LIGHTS], [LAMP]), records)).toEqual({
      ...NOTHING,
      rules: 1,
      replayed: ["lights"],
      facts: 1,
      compared: ["lamp"],
      coveredElsewhere: [
        { kind: "fact", name: "lamp", reasons: [{ module: "FRONT", why: "no reader" }] },
        { kind: "rule", name: "lights", reasons: [{ module: "FRONT", why: "no switch" }] },
      ],
    });
  });

  it("leaves out of both lists the rule dims that no model given has", () => {
    const front = record("FRONT", { replayed: ["lights"], leftOut: { rules: { dims: "a dimmer does it" } } });

    expect(replayedReport(given([LIGHTS]), [front])).toEqual({ ...NOTHING, rules: 1, replayed: ["lights"] });
  });

  it("lists one reason once when FRONT runs twice with it, and keeps the reason of BACK beside it", () => {
    const front = record("FRONT", { leftOut: { rules: { mends: "by hand" } } });
    const back = record("BACK", { leftOut: { rules: { mends: "by hand" } } });

    expect(replayedReport(given([MENDS]), [back, front, front])).toMatchObject({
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

    expect(replayedReport(given([LIGHTS, MENDS]), [front, front])).toMatchObject({
      forbiddenCalls: [
        { name: "lights", reasons: [{ module: "FRONT", why: "no harm" }] },
        { name: "mends", reasons: [{ module: "FRONT", why: "idempotent" }] },
      ],
    });
  });

  it("lists the compared facts glow and lamp sorted by name, and drops bell, which no model given has", () => {
    const records = [record("FRONT", { facts: ["lamp", "bell"] }), record("BACK", { facts: ["glow", "lamp"] })];

    expect(replayedReport(given([], [LAMP, GLOW]), records)).toEqual({ ...NOTHING, facts: 2, compared: ["glow", "lamp"] });
  });

  it("calls glow an unexplained fact, with its place, when no record compares it or leaves it out", () => {
    expect(replayedReport(given([], [LAMP, GLOW]), [record("FRONT", { facts: ["lamp"] })])).toEqual({ ...NOTHING, facts: 2, compared: ["lamp"], unexplainedFacts: [GLOW] });
  });

  it("calls neither lamp nor glow unexplained when one record compares lamp and another leaves glow out", () => {
    const records = [record("FRONT", { facts: ["lamp"] }), record("BACK", { leftOut: { facts: { glow: "nobody looks" } } })];

    expect(replayedReport(given([], [LAMP, GLOW]), records)).toMatchObject({ unexplainedFacts: [] });
  });

  it("calls the porch rule mends unexplained when only a test that loads shed.maude replays a mends of its own", () => {
    const shed = record("SHED", { files: SHED_FILES, replayed: ["mends"] });

    expect(replayedReport(given([MENDS]), [shed])).toEqual({ ...NOTHING, rules: 1, unexplained: [MENDS] });
  });

  it("calls the porch fact lamp unexplained when only a test that loads shed.maude compares a lamp of its own", () => {
    const shed = record("SHED", { files: SHED_FILES, facts: ["lamp"] });

    expect(replayedReport(given([], [LAMP]), [shed])).toEqual({ ...NOTHING, facts: 1, unexplainedFacts: [LAMP] });
  });

  it("takes no reason for mends or lamp from a test that loads shed.maude only", () => {
    const shed = record("SHED", { files: SHED_FILES, leftOut: { rules: { mends: "by hand" }, facts: { lamp: "no reader" }, forbiddenCalls: { mends: "idempotent" } } });

    expect(replayedReport(given([MENDS], [LAMP]), [shed])).toEqual({ ...NOTHING, rules: 1, unexplained: [MENDS], facts: 1, unexplainedFacts: [LAMP] });
  });

  it("counts lights as replayed when porch.maude is the second file a record loads", () => {
    const front = record("FRONT", { files: [...SHED_FILES, ...PORCH_FILES], replayed: ["lights"] });

    expect(replayedReport(given([LIGHTS]), [front])).toEqual({ ...NOTHING, rules: 1, replayed: ["lights"] });
  });
});

describe("replayedReport for porch.maude and shed.maude, and a record that loads porch.maude and barn.maude only", () => {
  const SHED_MENDS = { ...MENDS, file: "shed.maude" };
  const SHED_LAMP = { ...LAMP, file: "shed.maude" };
  const models = given([LIGHTS, SHED_MENDS], [GLOW, SHED_LAMP]);
  const files = [...PORCH_FILES, resolve("barn.maude")];
  const untouched = { ...NOTHING, rules: 2, unexplained: [LIGHTS, SHED_MENDS], facts: 2, unexplainedFacts: [GLOW, SHED_LAMP] };

  it("calls the shed rule mends unexplained when the record replays lights and mends", () => {
    const front = record("FRONT", { files, replayed: ["lights", "mends"] });

    expect(replayedReport(models, [front])).toEqual({ ...untouched, replayed: ["lights"], unexplained: [SHED_MENDS] });
  });

  it("calls the shed fact lamp unexplained when the record compares glow and lamp", () => {
    const front = record("FRONT", { files, facts: ["glow", "lamp"] });

    expect(replayedReport(models, [front])).toEqual({ ...untouched, compared: ["glow"], unexplainedFacts: [SHED_LAMP] });
  });

  it("takes no reason for the shed rule mends from the record", () => {
    const front = record("FRONT", { files, leftOut: { rules: { mends: "by hand" } } });

    expect(replayedReport(models, [front])).toEqual(untouched);
  });

  it("takes no reason for the shed fact lamp from the record", () => {
    const front = record("FRONT", { files, leftOut: { facts: { lamp: "no reader" } } });

    expect(replayedReport(models, [front])).toEqual(untouched);
  });

  it("lists no forbidden call of the shed rule mends from the record", () => {
    const front = record("FRONT", { files, leftOut: { forbiddenCalls: { mends: "idempotent" } } });

    expect(replayedReport(models, [front])).toEqual(untouched);
  });
});

describe("replayedReport for a fact lamp in porch.maude and another in shed.maude", () => {
  const SHED_LAMP = { ...LAMP, file: "shed.maude", line: 5, statements: ["shed:S1"] };
  const models = given([], [LAMP, SHED_LAMP]);
  const porch = (options: Parameters<typeof record>[1]): ReplayRecord => record("PORCH", options);
  const shed = (options: Parameters<typeof record>[1]): ReplayRecord => record("SHED", { files: SHED_FILES, ...options });
  const lastLine = (records: ReplayRecord[]): string | undefined => replayedText(replayedReport(models, records), "/project").at(-1);

  it("counts lamp once and calls the shed lamp unexplained when only porch.maude's lamp is compared", () => {
    expect(replayedReport(models, [porch({ facts: ["lamp"] })])).toEqual({ ...NOTHING, facts: 2, compared: ["lamp"], unexplainedFacts: [SHED_LAMP] });
  });

  it("lists lamp twice as compared when a record of each file compares it", () => {
    expect(replayedReport(models, [porch({ facts: ["lamp"] }), shed({ facts: ["lamp"] })])).toEqual({ ...NOTHING, facts: 2, compared: ["lamp", "lamp"] });
  });

  it("lists lamp as left out everywhere, not covered elsewhere, when porch.maude's is compared and shed.maude's is left out", () => {
    const records = [porch({ facts: ["lamp"] }), shed({ leftOut: { facts: { lamp: "no reader" } } })];

    expect(replayedReport(models, records)).toEqual({
      ...NOTHING,
      facts: 2,
      compared: ["lamp"],
      leftOutEverywhere: [{ kind: "fact", name: "lamp", reasons: [{ module: "SHED", why: "no reader" }] }],
    });
  });

  it("lists lamp once for each file, each with the reason given for that file, when both are left out", () => {
    const records = [shed({ leftOut: { facts: { lamp: "no reader" } } }), porch({ leftOut: { facts: { lamp: "no switch" } } })];

    expect(replayedReport(models, records)).toMatchObject({
      leftOutEverywhere: [
        { kind: "fact", name: "lamp", reasons: [{ module: "PORCH", why: "no switch" }] },
        { kind: "fact", name: "lamp", reasons: [{ module: "SHED", why: "no reader" }] },
      ],
    });
  });

  it("tells 1 of 2 facts compared and 1 left out when one lamp is compared and the other left out", () => {
    const records = [porch({ facts: ["lamp"] }), shed({ leftOut: { facts: { lamp: "no reader" } } })];

    expect(lastLine(records)).toEqual("1 of 2 facts compared, 1 left out with a reason, 0 unexplained");
  });

  it("tells 0 of 2 facts compared and 2 left out when both lamps are left out", () => {
    const records = [porch({ leftOut: { facts: { lamp: "no reader" } } }), shed({ leftOut: { facts: { lamp: "no reader" } } })];

    expect(lastLine(records)).toEqual("0 of 2 facts compared, 2 left out with a reason, 0 unexplained");
  });
});
