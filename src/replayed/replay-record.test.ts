import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { stepsOf } from "../behavior/steps-of.js";
import { loadedSources } from "../maude/loaded-sources.js";
import { LIBRARY, runCases } from "../vitest/fixtures/run-cases.js";
import type { ReplayRecord } from "./replay-record.js";

const CASES = ["dormant-left-out.case", "door-without-opens.case", "bell-unheard.case", "operators-only.case", "correct.case", "reader-without-refused-declared.case"];

let records: ReplayRecord[];

const recordsOf = (module: string): ReplayRecord[] => records.filter((record) => record.module === module);

const sorted = ({ files, replayed, facts, ...others }: ReplayRecord): ReplayRecord => ({ ...others, files: [...files].sort(), replayed: [...replayed].sort(), facts: [...facts].sort() });

const fixture = (name: string): string[] => [resolve("src/vitest/fixtures", name)];

/** Runs the cases, with any further arguments of Vitest, and gives back the records they wrote. */
function recordsWritten(args: string[]): ReplayRecord[] {
  const folder = mkdtempSync(join(tmpdir(), "spec-proof-records-"));

  runCases({ SPEC_PROOF_REPLAYED_TO: folder }, args);

  return readdirSync(folder).map((file) => sorted(JSON.parse(readFileSync(join(folder, file), "utf8")) as ReplayRecord));
}

beforeAll(() => {
  records = recordsWritten(CASES);
}, 120_000);

describe("the records testModel writes into SPEC_PROOF_REPLAYED_TO", () => {
  it("records lamp-lights as replayed, the fact lamp as compared and lamp-is-mended with its reason", () => {
    expect(recordsOf("DORMANT-CHECK")).toEqual([
      {
        module: "DORMANT-CHECK",
        files: fixture("dormant.maude"),
        replayed: ["lamp-lights"],
        facts: ["lamp"],
        leftOut: { facts: {}, rules: { "lamp-is-mended": "a broken lamp is replaced" }, forbiddenCalls: {} },
      },
    ]);
  });

  it("records no rule and no fact when the way to door-closes needs door-opens, which has no function", () => {
    expect(recordsOf("DOOR-CHECK")).toEqual([
      { module: "DOOR-CHECK", files: fixture("door.maude"), replayed: [], facts: [], leftOut: { facts: {}, rules: { "door-opens": "a motor opens the door" }, forbiddenCalls: {} } },
    ]);
  });

  it("records lamp-hums, which changes no fact, as replayed, and not bell-rings, which changes only the left out fact bell", () => {
    expect(recordsOf("BELL-CHECK")).toEqual([
      {
        module: "BELL-CHECK",
        files: fixture("bell.maude"),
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
    ).toEqual([facts.filter((fact) => fact !== "refused").sort(), [...facts].sort()]);
  });

  it("records every file the library check file loads, by its absolute path", () => {
    const loaded = loadedSources(LIBRARY.checkFile).map(({ file }) => file);

    expect(recordsOf(LIBRARY.module)[0]?.files).toEqual(loaded.sort());
  });

  it("writes none for the table of operators-only.case, which tests no rule", () => {
    expect(records.map(({ module }) => module).sort()).toEqual(["BELL-CHECK", "DOOR-CHECK", "DORMANT-CHECK", LIBRARY.module, LIBRARY.module]);
  });
});

describe("the records of testModel calls whose steps do not all run and pass", () => {
  let unpassed: ReplayRecord[];

  beforeAll(() => {
    unpassed = recordsWritten(["not-written.case", "door-stuck.case"]);
  }, 120_000);

  it("records member-borrows and not member-reserves, whose steps are all skipped as notWrittenYet()", () => {
    const replayed = unpassed.filter(({ module }) => module === LIBRARY.module).flatMap((record) => record.replayed);

    expect({ borrows: replayed.includes("member-borrows"), reserves: replayed.includes("member-reserves") }).toEqual({ borrows: true, reserves: false });
  });

  it("records no rule and no fact when the one step of door-opens fails", () => {
    expect(unpassed.filter(({ module }) => module === "DOOR-CHECK").flatMap(({ replayed, facts }) => [...replayed, ...facts])).toEqual([]);
  });
});

describe("the records of a testModel call filtered by Vitest", () => {
  it.each([
    ["no-such-name", "matches no test"],
    ["facts the code does not read", "keeps only the facts test"],
  ])("records no rule and no fact when -t %s %s", (filter) => {
    expect(recordsWritten(["correct.case", "-t", filter]).flatMap(({ replayed, facts }) => [...replayed, ...facts])).toEqual([]);
  }, 60_000);
});

describe("the record of a testModel call whose reader returns passedOver, which no state of the model holds", () => {
  it("records passedOver: [] as compared, beside book, member, refused and reserved", () => {
    expect(recordsWritten(["reader-passed-over-empty.case"]).flatMap(({ facts }) => facts)).toEqual(["book", "member", "passedOver", "refused", "reserved"]);
  }, 60_000);
});
