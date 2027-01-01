import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { stepsOf } from "../behavior/steps-of.js";
import { LIBRARY, runCases } from "../vitest/fixtures/run-cases.js";
import type { ReplayRecord } from "./replay-record.js";

const CASES = ["dormant-left-out.case", "door-without-opens.case", "bell-unheard.case", "operators-only.case", "correct.case", "reader-without-refused-declared.case"];

let records: ReplayRecord[];

const recordsOf = (module: string): ReplayRecord[] => records.filter((record) => record.module === module);

beforeAll(() => {
  const folder = mkdtempSync(join(tmpdir(), "spec-proof-records-"));

  runCases({ SPEC_PROOF_REPLAYED_TO: folder }, CASES);
  records = readdirSync(folder).map((file) => JSON.parse(readFileSync(join(folder, file), "utf8")) as ReplayRecord);
}, 120_000);

describe("the records testModel writes into SPEC_PROOF_REPLAYED_TO", () => {
  it("records lamp-lights as replayed, the fact lamp as compared and lamp-is-mended with its reason", () => {
    expect(recordsOf("DORMANT-CHECK")).toEqual([
      {
        module: "DORMANT-CHECK",
        replayed: ["lamp-lights"],
        facts: ["lamp"],
        leftOut: { facts: {}, rules: { "lamp-is-mended": "a broken lamp is replaced" }, forbiddenCalls: {} },
      },
    ]);
  });

  it("records no rule as replayed when the way to door-closes needs door-opens, which has no function", () => {
    expect(recordsOf("DOOR-CHECK")).toEqual([
      { module: "DOOR-CHECK", replayed: [], facts: ["door"], leftOut: { facts: {}, rules: { "door-opens": "a motor opens the door" }, forbiddenCalls: {} } },
    ]);
  });

  it("records lamp-hums, which changes no fact, as replayed, and not bell-rings, which changes only the left out fact bell", () => {
    expect(recordsOf("BELL-CHECK").map((record) => ({ ...record, replayed: [...record.replayed].sort() }))).toEqual([
      {
        module: "BELL-CHECK",
        replayed: ["lamp-hums", "switch-on"],
        facts: ["lamp"],
        leftOut: { facts: { bell: "nobody hears the bell" }, rules: {}, forbiddenCalls: { "lamp-hums": "humming changes nothing" } },
      },
    ]);
  });

  it("keeps 2 records, with 3 and 4 compared facts, for two test files that run the one library model", () => {
    const { facts } = stepsOf(LIBRARY);

    expect(
      recordsOf(LIBRARY.module)
        .map((record) => record.facts)
        .sort((left, right) => left.length - right.length),
    ).toEqual([facts.filter((fact) => fact !== "refused"), facts]);
  });

  it("writes none for the table of operators-only.case, which tests no rule", () => {
    expect(records.map(({ module }) => module).sort()).toEqual(["BELL-CHECK", "DOOR-CHECK", "DORMANT-CHECK", LIBRARY.module, LIBRARY.module]);
  });
});
