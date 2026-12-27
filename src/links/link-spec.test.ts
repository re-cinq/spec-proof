import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { anchorHash } from "./anchor-hash.js";
import { linkSpec, linkSpecs, statedByExampleOnly, stampedModel } from "./link-spec.js";

const SPEC = ["# Door", "", "- The door opens when someone pushes it.", "- An open door is never locked.", ""].join("\n");

function doorModel(...body: string[]): string {
  const folder = mkdtempSync(join(tmpdir(), "spec-proof-links-"));

  writeFileSync(join(folder, "spec.md"), SPEC);
  writeFileSync(join(folder, "spec.maude"), ["*** A door.", "*** @spec door spec.md", "mod DOOR is", ...body, "endm", ""].join("\n"));

  return join(folder, "spec.maude");
}

const OPENS = ["  *** @stmt D1 @70eabaa0 the door opens", "  rl [door-opens] : { door(false) } => { door(true) } .", ""];
const NEVER_LOCKED = ["  *** @stmt D2 @d55f648e an open door is never locked", '  eq holds("door:D2", SOUP) = true .', ""];
const rulesOf = (file: string): string[] => linkSpec(file).problems.map(({ rule }) => rule);

describe("anchorHash", () => {
  it("gives the door statement 70eabaa0 with or without its list marker and its closing links", () => {
    expect([
      anchorHash("- The door opens when someone pushes it."),
      anchorHash("The door opens when someone pushes it. ([validated by opens @1e7912b3](door.test.ts#L4))"),
    ]).toEqual(["70eabaa0", "70eabaa0"]);
  });

  it("gives null for the line `- ok`, too short to tell apart", () => {
    expect(anchorHash("- ok")).toBeNull();
  });
});

describe("linkSpec", () => {
  it("links lending:L1 to line 7 of its spec with the rule and the effect that state it", () => {
    expect(linkSpec("examples/library/lending/spec.maude").links[0]).toEqual({
      statement: "lending:L1",
      words: "A member borrows the book from the shelf.",
      spec: { file: "examples/library/lending/spec.md", line: 7, hash: "32724857" },
      model: { file: "examples/library/lending/spec.maude", line: 28, kinds: ["effect", "rule"], rules: ["member-borrows"], operators: ["lend"] },
    });
  });

  it("links all 15 modelled statements of the library example and reports nothing", () => {
    const reports = ["lending", "reservations"].map((spec) => linkSpec(`examples/library/${spec}/spec.maude`));

    expect(reports.map(({ links, problems }) => [links.length, problems])).toEqual([
      [6, []],
      [9, []],
    ]);
  });

  it("reports nothing for a door model that tags both statements", () => {
    expect(rulesOf(doorModel(...OPENS, ...NEVER_LOCKED))).toEqual([]);
  });

  it.each([
    { rule: "unmodelled-statement", body: OPENS },
    { rule: "stale-link", body: [...OPENS, "  *** @stmt D2 @00000000 gone", '  eq holds("door:D2", SOUP) = true .'] },
    { rule: "unstamped-tag", body: [...OPENS, "  *** @stmt D2 @L4 never locked", '  eq holds("door:D2", SOUP) = true .'] },
    { rule: "unlinked-tag", body: [...OPENS, "  *** @stmt D2 never locked", '  eq holds("door:D2", SOUP) = true .'] },
    { rule: "untagged-name", body: [...OPENS, ...NEVER_LOCKED, '  eq holds("door:D3", SOUP) = true .'] },
    { rule: "empty-tag", body: [...OPENS, "  *** @stmt D2 @d55f648e never locked", "", '  eq holds("door:D2", SOUP) = true .'] },
    { rule: "duplicate-tag", body: [...OPENS, ...NEVER_LOCKED, ...NEVER_LOCKED] },
  ])("reports $rule", ({ rule, body }) => {
    expect(rulesOf(doorModel(...body))).toContain(rule);
  });

  it("accepts a statement left out with @skip and its reason", () => {
    expect(rulesOf(doorModel(...OPENS, "  *** @skip @d55f648e locks are another spec's"))).toEqual([]);
  });

  it("reports spec-tag for a model that names no spec", () => {
    expect(rulesOf("src/check/fixtures/door-spec.maude")).toEqual(["spec-tag"]);
  });
});

describe("stampedModel", () => {
  it("replaces @L4 with d55f648e, the hash of line 4 of the spec", () => {
    const file = doorModel("  *** @stmt D2 @L4 never locked", '  eq holds("door:D2", SOUP) = true .');

    expect(stampedModel(file)).toContain("*** @stmt D2 @d55f648e never locked");
  });
});

function doorParts(parts: Record<string, string[]>): string[] {
  const folder = mkdtempSync(join(tmpdir(), "spec-proof-links-"));

  writeFileSync(join(folder, "spec.md"), SPEC);

  return Object.entries(parts).map(([name, body]) => {
    const file = join(folder, `${name}.maude`);

    writeFileSync(file, ["*** A part of a door.", "*** @spec door spec.md", `mod ${name.toUpperCase()} is`, ...body, "endm", ""].join("\n"));

    return file;
  });
}

describe("linkSpecs", () => {
  it("links D1 from opening.maude and D2 from locking.maude with nothing to fix", () => {
    const report = linkSpecs(doorParts({ opening: OPENS, locking: NEVER_LOCKED }));

    expect({ statements: report.links.map(({ statement }) => statement), problems: report.problems }).toEqual({
      statements: ["door:D1", "door:D2"],
      problems: [],
    });
  });

  it("reports line 4 once as unmodelled when neither part states D2", () => {
    const report = linkSpecs(doorParts({ opening: OPENS, hinges: [] }));

    expect(report.problems.map(({ line, rule }) => ({ line, rule }))).toEqual([{ line: 4, rule: "unmodelled-statement" }]);
  });

  it("reports D1 tagged in opening.maude and again in locking.maude as duplicate-tag", () => {
    const report = linkSpecs(doorParts({ opening: OPENS, locking: [...OPENS, ...NEVER_LOCKED] }));

    expect(report.problems.map(({ rule }) => rule)).toEqual(["duplicate-tag"]);
  });

  it("finds nothing to fix when locking.maude names door:D1, which opening.maude tags", () => {
    const usesD1 = [...NEVER_LOCKED, '  eq holds("door:D1", SOUP) = true .', ""];

    expect(linkSpecs(doorParts({ opening: OPENS, locking: usesD1 })).problems).toEqual([]);
  });

  it("skips line 4 for both parts when hinges.maude skips @d55f648e", () => {
    const report = linkSpecs(doorParts({ opening: OPENS, hinges: ["  *** @skip @d55f648e locks are outside the model"] }));

    expect({ skipped: report.skipped, problems: report.problems }).toEqual({ skipped: ["d55f648e"], problems: [] });
  });
});

const SECTIONS = ["# Door", "", "## D1 Opening", "", "- The door opens when someone pushes it.", "", "## D12 Locking", "", "- An open door is never locked.", ""].join("\n");

function sectionModel(tag: string, ...body: string[]): string {
  const folder = mkdtempSync(join(tmpdir(), "spec-proof-links-"));

  writeFileSync(join(folder, "spec.md"), SECTIONS);
  writeFileSync(join(folder, "opening.maude"), ["*** The opening of a door.", `*** @spec door ${tag}`, "mod OPENING is", ...body, "endm", ""].join("\n"));

  return join(folder, "opening.maude");
}

describe("a model of one section", () => {
  it("finds nothing to fix in a model of spec.md#D1 that states the one statement of that section", () => {
    expect(linkSpec(sectionModel("spec.md#D1", ...OPENS)).problems).toEqual([]);
  });

  it("reports line 5 as unmodelled when a model of spec.md#D1 states nothing", () => {
    expect(linkSpec(sectionModel("spec.md#D1")).problems.map(({ line, rule }) => ({ line, rule }))).toEqual([
      { line: 5, rule: "unmodelled-statement" },
    ]);
  });

  it("reports section-missing for spec.md#D3, a heading the spec does not have", () => {
    expect(linkSpec(sectionModel("spec.md#D3")).problems.map(({ rule }) => rule)).toEqual(["section-missing"]);
  });

  it("claims the section headed D12 Locking when the tag says spec.md#D12+Locking", () => {
    expect(linkSpec(sectionModel("spec.md#D12+Locking")).problems.map(({ line, rule }) => ({ line, rule }))).toEqual([
      { line: 9, rule: "unmodelled-statement" },
    ]);
  });

  it("counts 1 statement in sections no model claims for a model of spec.md#D1 alone", () => {
    const file = sectionModel("spec.md#D1", ...OPENS);

    expect(linkSpecs([file]).unclaimed?.map(({ statements }) => statements)).toEqual([1]);
  });

  it("counts no unclaimed statements for a model of the whole door spec", () => {
    expect(linkSpecs([doorModel(...OPENS, ...NEVER_LOCKED)]).unclaimed).toEqual([]);
  });

  it("reports lines 5 and 9 for a model of spec.md#D1,D12 that states nothing", () => {
    expect(linkSpec(sectionModel("spec.md#D1,D12")).problems.map(({ line }) => line)).toEqual([5, 9]);
  });
});

describe("statedByExampleOnly", () => {
  it("names door:D2 when only a scenario states it, and not door:D1, which a rule states", () => {
    const example = ["  *** @stmt D2 @d55f648e an open door is never locked", '  eq scenario("door:D2") = true .', ""];

    expect(statedByExampleOnly(linkSpec(doorModel(...OPENS, ...example)).links)).toEqual(["door:D2"]);
  });
});
