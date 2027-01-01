import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { fixModels } from "./fix-links.js";
import { linkSpec, linkSpecs } from "./link-spec.js";

const OPENS = ["  *** @stmt D1 @70eabaa0 the door opens", "  rl [door-opens] : { door(false) } => { door(true) } .", ""];
const folderWith = (spec: string[]): string => {
  const folder = mkdtempSync(join(tmpdir(), "spec-proof-fix-"));

  writeFileSync(join(folder, "spec.md"), spec.join("\n"));

  return folder;
};
const partIn = (folder: string, name: string, claim: string, ...body: string[]): string => {
  const file = join(folder, `${name}.maude`);

  writeFileSync(file, ["*** A part of a door.", `*** @spec door spec.md${claim}`, `mod ${name.toUpperCase()} is`, ...body, "endm", ""].join("\n"));

  return file;
};
const rulesOf = (file: string): string[] => linkSpec(file).problems.map(({ rule }) => rule);

describe("fixModels, a tag of a statement that is gone", () => {
  const DOOR = ["# Door", "", "- The door opens when someone pushes it.", ""];
  const GONE = ["  *** @stmt D2 @00000000 gone entirely", ""];

  it("deletes the tag line of statement D2, under which nothing stands", () => {
    const file = partIn(folderWith(DOOR), "opening", "", ...OPENS, ...GONE);

    fixModels([file]);

    expect(readFileSync(file, "utf8")).toEqual(["*** A part of a door.", "*** @spec door spec.md", "mod OPENING is", ...OPENS, "", "endm", ""].join("\n"));
  });

  it("keeps the tag of D2 when the invariant holds(door:D2) stands under it", () => {
    const file = partIn(folderWith(DOOR), "opening", "", ...OPENS, "  *** @stmt D2 @00000000 gone entirely", '  eq holds("door:D2", SOUP) = true .', "");

    fixModels([file]);

    expect(rulesOf(file)).toEqual(["statement-removed"]);
  });

  it("keeps the tag of D2 when the rule door-locks stands under it", () => {
    const file = partIn(folderWith(DOOR), "opening", "", ...OPENS, "  *** @stmt D2 @00000000 gone entirely", "  rl [door-locks] : { door(true) } => { door(false) } .", "");

    fixModels([file]);

    expect(rulesOf(file)).toEqual(["statement-removed"]);
  });

  it("stamps @L3 with the hash of line 3 in the same run", () => {
    const file = partIn(folderWith(DOOR), "opening", "", "  *** @stmt D1 @L3 the door opens", "  rl [door-opens] : { door(false) } => { door(true) } .", "");

    fixModels([file]);

    expect(readFileSync(file, "utf8")).toContain("*** @stmt D1 @70eabaa0 the door opens");
  });
});

describe("fixModels, a renamed heading", () => {
  const RENAMED = ["# Door", "", "## D1 Entry", "", "- The door opens when someone pushes it.", "", "## D2 Locking", "", "- An open door is never locked.", ""];

  it("rewrites the claim D1+Opening to D1+Entry when the only statement linked by the part sits under the unclaimed heading D1 Entry", () => {
    const file = partIn(folderWith(RENAMED), "opening", "#D1+Opening", ...OPENS);

    fixModels([file]);

    expect(readFileSync(file, "utf8").split("\n")[1]).toEqual("*** @spec door spec.md#D1+Entry");
  });

  it("finds nothing section-missing once the claim is rewritten", () => {
    const file = partIn(folderWith(RENAMED), "opening", "#D1+Opening", ...OPENS);

    fixModels([file]);

    expect(rulesOf(file)).toEqual([]);
  });

  it("leaves the claim D1+Opening when another part claims D1 Entry", () => {
    const folder = folderWith(RENAMED);
    const file = partIn(folder, "opening", "#D1+Opening", ...OPENS);
    const other = partIn(folder, "entry", "#D1");

    fixModels([file, other]);

    expect(rulesOf(file)).toContain("section-missing");
  });

  it("leaves the claim when the part's tags link statements under two headings", () => {
    const file = partIn(folderWith(RENAMED), "opening", "#D1+Opening", ...OPENS, "  *** @stmt D2 @d55f648e an open door is never locked", '  eq holds("door:D2", SOUP) = true .', "");

    fixModels([file]);

    expect(rulesOf(file)).toContain("section-missing");
  });

  it("leaves the claim when the part links no statement", () => {
    const file = partIn(folderWith(RENAMED), "opening", "#D1+Opening");

    fixModels([file]);

    expect(rulesOf(file)).toContain("section-missing");
  });

  it("leaves the claim when the new heading holds a comma", () => {
    const file = partIn(folderWith(RENAMED.map((line) => line.replace("D1 Entry", "D1 Entry, exit"))), "opening", "#D1+Opening", ...OPENS);

    fixModels([file]);

    expect(rulesOf(file)).toContain("section-missing");
  });
});

describe("fixModels, a hash spec-proof 0.4.3 took over the closing links as well", () => {
  const DOOR = ["# Door", "", "- The door opens when someone pushes it ([validated by opens](door.test.ts#L4)).", "- An open door is never locked ([validated by locks](door.test.ts#L9)).", ""];
  const OUTDATED = ["  *** @stmt D1 @15880325 the door opens", "  rl [door-opens] : { door(false) } => { door(true) } .", "", "  *** @skip @eeb2602e checked by hand", ""];

  it("is outdated-hash for the tag and the skip, and for nothing else", () => {
    expect(linkSpec(partIn(folderWith(DOOR), "opening", "", ...OUTDATED)).problems.map(({ rule, line }) => ({ rule, line }))).toEqual([
      { rule: "outdated-hash", line: 4 },
      { rule: "outdated-hash", line: 7 },
    ]);
  });

  it("is the one problem of D1 when locking.maude names door:D1, which opening.maude tags", () => {
    const folder = folderWith(DOOR);
    const parts = [partIn(folder, "opening", "", ...OUTDATED), partIn(folder, "locking", "", '  eq holds("door:D1", SOUP) = true .', "")];

    expect(linkSpecs(parts).problems.map(({ rule, about }) => ({ rule, about }))).toEqual([{ rule: "outdated-hash", about: "door:D1" }, { rule: "outdated-hash", about: undefined }]);
  });

  it("is replaced by 70eabaa0 and d55f648e, with the tag, the skip and the rule kept", () => {
    const file = partIn(folderWith(DOOR), "opening", "", ...OUTDATED);

    fixModels([file]);

    expect({ text: readFileSync(file, "utf8"), problems: rulesOf(file) }).toEqual({
      text: ["*** A part of a door.", "*** @spec door spec.md", "mod OPENING is", ...OUTDATED, "endm", ""].join("\n").replace("@15880325", "@70eabaa0").replace("@eeb2602e", "@d55f648e"),
      problems: [],
    });
  });

  it("keeps the one skip of two equal lines and gives it their hash d55f648e", () => {
    const file = partIn(folderWith(["# Door", "", ...DOOR.slice(2, 4), DOOR[3] ?? "", ""]), "opening", "", ...OUTDATED);

    fixModels([file]);

    expect({ skipped: readFileSync(file, "utf8").includes("*** @skip @d55f648e checked by hand"), problems: rulesOf(file) }).toEqual({ skipped: true, problems: [] });
  });

  it("is not 70eabaa0 for the door statement with a broken link added, whose words `unless locked` 0.4.3 left out", () => {
    const file = partIn(folderWith(["# Door", "", "- The door opens when someone pushes it ([unless [locked](lock.md))", ""]), "opening", "", ...OPENS);

    fixModels([file]);

    expect({ kept: readFileSync(file, "utf8").includes("@stmt D1 @70eabaa0"), problems: rulesOf(file) }).toEqual({ kept: true, problems: ["statement-removed", "unmodelled-statement"] });
  });

  it("is skip-stale for the skip of `No logs`, whose words without the link are too short for a hash", () => {
    const file = partIn(folderWith(["# Door", "", "- No logs ([test](a.ts)).", ""]), "opening", "", "  *** @skip @0759606c checked by hand", "");

    expect(rulesOf(file)).toEqual(["skip-stale"]);
  });
});
