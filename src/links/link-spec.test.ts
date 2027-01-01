import { createHash } from "node:crypto";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import { anchorHash, statementWords } from "./anchor-hash.js";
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

  it.each([
    ["a full stop after the links", "The door opens when someone pushes it ([validated by opens @1e7912b3](door.test.ts#L4))."],
    ["line 4 moved to line 90", "The door opens when someone pushes it ([validated by opens @1e7912b3](door.test.ts#L90))."],
    ["two groups", "The door opens when someone pushes it. ([from plan](https://plans.test/1)) ([validated by opens](door.test.ts#L4))"],
    ["a full stop between two groups", "The door opens when someone pushes it ([from plan](https://plans.test/1)). ([validated by opens](door.test.ts#L4))."],
    ["brackets and a code span in the label", "The door opens when someone pushes it. ([`door.test.ts@1e7912b3`](door.test.ts#L4), [validated by opens [id] (twice)](a/[id]/door.test.ts#L9))"],
    ["words between the links", "The door opens when someone pushes it. ([validated by opens](door.test.ts#L4); implemented by [door.ts](door.ts#L1))"],
    ["a title on the link", 'The door opens when someone pushes it. ([opens](door.test.ts#L4 "smoke test"))'],
    ["escaped quotes in the title and an escaped bracket in the target", String.raw`The door opens when someone pushes it. ([opens](a\)b.test.ts#L14 "the \"door\" test"))`],
    ["an opening bracket in a code span of the label", "The door opens when someone pushes it. ([`accepts [ input`](door.test.ts#L14), [a lone ` stays](a.ts))"],
    ["brackets three deep in the label", "The door opens when someone pushes it. ([validated by `matrix[rows[0]]`](door.test.ts#L4))"],
    ["brackets in the target", "The door opens when someone pushes it. ([opens](<app/(door)/a b.test.ts>), [opens](app/(door)/b.test.ts#L4))"],
  ])("gives 70eabaa0 for the door statement with %s", (_, line) => {
    expect(anchorHash(line)).toEqual("70eabaa0");
  });

  it.each([
    ["a link inside the sentence", "The [door](door.md) opens when someone pushes it.", "The [gate](door.md) opens when someone pushes it."],
    ["a closing remark that holds a link", "The door opens (see [the gate](gate.md)).", "The door opens (see [the lock](gate.md))."],
    ["a group of links before the last words", "The door opens ([gate](gate.md)) when pushed ([a](a.ts)).", "The door opens ([lock](gate.md)) when pushed ([a](a.ts))."],
    ["the label of a link whose target is broken", "The door opens ([unless locked](<broken)).", "The door opens ([even if locked](<broken))."],
    ["the label of a link whose target holds an escaped space", String.raw`The door opens ([unless locked](door\ a.ts)).`, String.raw`The door opens ([even if locked](door\ a.ts)).`],
    ["the text around a link inside brackets", "The door opens ([unless [locked](lock.md)](a.ts)).", "The door opens ([even if [locked](lock.md)](a.ts))."],
    ["the label of a link whose closing bracket is escaped", String.raw`The door opens ([unless locked](a\) clause).`, String.raw`The door opens ([even if locked](a\) clause).`],
  ])("gives two hashes for two statements that differ in %s", (_, one, other) => {
    expect(anchorHash(one)).not.toEqual(anchorHash(other));
  });

  it.each([
    ["20000 groups of links", "([a](b))".repeat(20_000)],
    ["a label that never closes after 20000 escapes", `([[[${String.raw`\x`.repeat(20_000)}`],
    ["a target that never closes after 20000 escapes", `([a]((${String.raw`\x`.repeat(20_000)}`],
  ])("reads a line of %s and a last word as its own words within a second", (_, start) => {
    const line = `${start} pushed`;
    const startedAt = performance.now();

    expect({ words: statementWords(line) === line, withinASecond: performance.now() - startedAt < 1000 }).toEqual({ words: true, withinASecond: true });
  });

  it("keeps the full stop of a statement whose two groups of links are left out of its words", () => {
    expect(statementWords("- The door opens. ([from plan](https://plans.test/1)). ([validated by opens](door.test.ts#L4))")).toEqual("The door opens.");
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
      model: { file: "examples/library/lending/spec.maude", line: 21, kinds: ["effect", "rule"], rules: ["member-borrows"], operators: ["lend"] },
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
    { rule: "statement-removed", body: [...OPENS, "  *** @stmt D2 @00000000 gone", '  eq holds("door:D2", SOUP) = true .'] },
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

  it("lists line 4, its words and the reason in leftOut for the @skip at model line 7", () => {
    const file = doorModel(...OPENS, "  *** @skip @d55f648e locks are another spec's");

    expect(linkSpec(file).leftOut).toEqual([
      { file, line: 7, spec: { file: expect.stringMatching(/spec\.md$/), line: 4 }, words: "An open door is never locked.", reason: "locks are another spec's" },
    ]);
  });

  it("lists lines 4 and 5 in leftOut when one @skip cites the hash of two statements with the same words", () => {
    const file = doorModel(...OPENS, "  *** @skip @d55f648e locks are another spec's");

    writeFileSync(join(dirname(file), "spec.md"), SPEC.replace("- An open door is never locked.", "- An open door is never locked.\n- An open door is never locked."));

    expect(linkSpec(file).leftOut.map(({ spec }) => spec.line)).toEqual([4, 5]);
  });

  it("lists nothing in leftOut for a stale @skip of @00000000", () => {
    expect(linkSpec(doorModel(...OPENS, "  *** @skip @00000000 says nothing a run does")).leftOut).toEqual([]);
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

  it("gives two leftOut entries when hinges.maude and locks.maude both skip @d55f648e", () => {
    const files = doorParts({ opening: OPENS, hinges: ["  *** @skip @d55f648e hinges never lock"], locks: ["  *** @skip @d55f648e locks are outside the model"] });

    expect(linkSpecs(files).leftOut).toMatchObject([
      { file: files[1], line: 4, reason: "hinges never lock" },
      { file: files[2], line: 4, reason: "locks are outside the model" },
    ]);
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

function modelWithSpec(specLines: string[], tag: string, ...body: string[]): string {
  const folder = mkdtempSync(join(tmpdir(), "spec-proof-links-"));

  writeFileSync(join(folder, "spec.md"), specLines.join("\n"));
  writeFileSync(join(folder, "opening.maude"), ["*** A door.", `*** @spec door ${tag}`, "mod OPENING is", ...body, "endm", ""].join("\n"));

  return join(folder, "opening.maude");
}

describe("fenced code blocks of a spec", () => {
  const FENCED_STATEMENT = ["# Door", "", "- The door opens when someone pushes it.", "", "```yaml", "- A fenced door never locks itself.", "```", ""];

  it("reports nothing for a list item inside a ``` fence that the model does not tag", () => {
    expect(rulesOf(modelWithSpec(FENCED_STATEMENT, "spec.md", ...OPENS))).toEqual([]);
  });

  it("reports nothing for a list item inside a ~~~ fence that the model does not tag", () => {
    expect(rulesOf(modelWithSpec(FENCED_STATEMENT.map((line) => line.replace("```yaml", "~~~").replace(/^```$/, "~~~")), "spec.md", ...OPENS))).toEqual([]);
  });

  it("keeps the section D1 open across a `## notes` comment line inside a fence", () => {
    const spec = ["# Door", "", "## D1 Opening", "", "```sh", "## notes", "```", "", "- The door opens when someone pushes it.", "", "## D2 Locking", ""];

    expect(linkSpec(modelWithSpec(spec, "spec.md#D1")).problems.map(({ line, rule }) => ({ line, rule }))).toEqual([{ line: 9, rule: "unmodelled-statement" }]);
  });

  it("links line 3 alone, not its fenced copy, for @70eabaa0", () => {
    const spec = ["# Door", "", "- The door opens when someone pushes it.", "", "```", "- The door opens when someone pushes it.", "```", ""];

    expect(linkSpec(modelWithSpec(spec, "spec.md", ...OPENS)).links.map(({ spec: { line } }) => line)).toEqual([3]);
  });

  it("counts no unclaimed statements for a fenced list item outside the claimed section D1", () => {
    const spec = ["# Door", "", "## D1 Opening", "", "- The door opens when someone pushes it.", "", "## D2 Notes", "", "```", "- An example list item.", "```", ""];

    expect(linkSpecs([modelWithSpec(spec, "spec.md#D1", ...OPENS)]).unclaimed).toEqual([]);
  });
});

describe("a tag whose hash no line of the spec carries", () => {
  const REWORDED = ["  *** @stmt D2 @00000000 an open door is never locked or shut", '  eq holds("door:D2", SOUP) = true .', ""];
  const problemsOf = (...body: string[]) => linkSpec(doorModel(...body)).problems.filter(({ rule }) => rule.startsWith("statement-"));

  it("is statement-reworded naming line 4 and its present words when they share 6 of 8 words with the tag", () => {
    expect(problemsOf(...OPENS, ...REWORDED)).toEqual([
      {
        file: expect.stringContaining("spec.maude"),
        line: 7,
        rule: "statement-reworded",
        message: expect.stringMatching(/^@stmt D2 cites words that no line of \S+spec\.md carries; line 4 reads "An open door is never locked\." and the model under the tag must be read again against them$/),
      },
    ]);
  });

  it("is statement-removed and fixable when nothing stands under the tag D2 and nothing names door:D2", () => {
    expect(problemsOf(...OPENS, "  *** @stmt D2 @00000000 gone entirely", "").map(({ rule, fixable }) => ({ rule, fixable }))).toEqual([{ rule: "statement-removed", fixable: true }]);
  });

  it("is skip-stale and fixable when a @skip cites @00000000, which no line carries", () => {
    const stale = linkSpec(doorModel(...OPENS, "  *** @skip @00000000 says nothing a run does", "")).problems.filter(({ rule }) => rule === "skip-stale");

    expect(stale.map(({ rule, fixable, line }) => ({ rule, fixable, line }))).toEqual([{ rule: "skip-stale", fixable: true, line: 7 }]);
  });

  it("is statement-removed and not fixable when an invariant holds(door:D2) stands under the tag", () => {
    expect(problemsOf(...OPENS, "  *** @stmt D2 @00000000 gone entirely", '  eq holds("door:D2", SOUP) = true .', "").map(({ rule, fixable, message }) => ({ rule, fixable, message }))).toEqual([
      { rule: "statement-removed", fixable: undefined, message: expect.stringMatching(/; what the model states under it still stands$/) },
    ]);
  });

  it("is statement-removed and not fixable, naming rule door-locks and operator lock, when they stand under the tag", () => {
    const body = [...OPENS, "  *** @stmt D2 @00000000 gone entirely", "  op lock : -> Fact .", "  rl [door-locks] : { door(true) } => { door(false) } .", ""];

    expect(problemsOf(...body).map(({ rule, fixable, message }) => ({ rule, fixable, message }))).toEqual([
      {
        rule: "statement-removed",
        fixable: undefined,
        message: expect.stringMatching(/^no line of \S+spec\.md carries @00000000, which @stmt D2 cites; the rules door-locks and the operators lock still stand under it$/),
      },
    ]);
  });

  it("is statement-removed when the only similar line is linked by another tag", () => {
    const body = [...OPENS, ...NEVER_LOCKED, ...REWORDED.map((line) => line.replace("D2", "D3"))];

    expect(problemsOf(...body).map(({ rule }) => rule)).toEqual(["statement-removed"]);
  });
});

const sha8 = (text: string): string => createHash("sha256").update(text).digest("hex").slice(0, 8);
const OPENS_RULE = "rl [door-opens] : { door(false) } => { door(true) } .";
const stampedOpens = (stamp: string): string[] => [`  *** @stmt D1 @70eabaa0 =${stamp} the door opens`, `  ${OPENS_RULE}`, ""];

describe("the model stamp of a tag", () => {
  it("reports nothing for a tag whose =stamp is the hash of the text it covers", () => {
    expect(rulesOf(doorModel(...stampedOpens(sha8(OPENS_RULE)), ...NEVER_LOCKED))).toEqual([]);
  });

  it("reports model-changed at line 4 naming door:D1 when the rule under its tag no longer hashes to =00000000", () => {
    expect(linkSpec(doorModel(...stampedOpens("00000000"), ...NEVER_LOCKED)).problems).toMatchObject([
      { line: 4, rule: "model-changed", message: expect.stringContaining("door:D1") },
    ]);
  });

  it("still links the statement of a tag whose model changed", () => {
    expect(linkSpec(doorModel(...stampedOpens("00000000"), ...NEVER_LOCKED)).links.map(({ statement }) => statement)).toEqual(["door:D1", "door:D2"]);
  });

  it("keeps the stamp when the model only gains a comment, spaces and a line break", () => {
    const body = ["  *** @stmt D1 @70eabaa0 =" + sha8(OPENS_RULE) + " the door opens", "  rl [door-opens] :   { door(false) }   *** why", "     => { door(true) } .", ""];

    expect(rulesOf(doorModel(...body, ...NEVER_LOCKED))).toEqual([]);
  });

  it("counts 2 statements without a model stamp when neither tag carries one", () => {
    expect(linkSpec(doorModel(...OPENS, ...NEVER_LOCKED)).withoutModelStamp).toEqual(2);
  });

  it("counts 1 statement without a model stamp when D1 carries one", () => {
    expect(linkSpec(doorModel(...stampedOpens(sha8(OPENS_RULE)), ...NEVER_LOCKED)).withoutModelStamp).toEqual(1);
  });

  it("sums the unstamped statements of two parts to 2", () => {
    expect(linkSpecs(doorParts({ opening: OPENS, locking: NEVER_LOCKED })).withoutModelStamp).toEqual(2);
  });
});
