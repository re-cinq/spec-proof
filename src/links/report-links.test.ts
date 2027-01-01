import { createHash } from "node:crypto";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { linkSpecs } from "./link-spec.js";
import { linksText } from "./report-links.js";

function doorModel(stamp: string): string {
  const folder = mkdtempSync(join(tmpdir(), "spec-proof-report-"));

  writeFileSync(join(folder, "spec.md"), ["# Door", "", "- The door opens when someone pushes it.", ""].join("\n"));
  writeFileSync(
    join(folder, "spec.maude"),
    ["*** A door.", "*** @spec door spec.md", "mod DOOR is", `  *** @stmt D1 @70eabaa0${stamp} the door opens`, "  rl [door-opens] : { door(false) } => { door(true) } .", "endm", ""].join("\n"),
  );

  return join(folder, "spec.maude");
}

const OPENS_RULE = "rl [door-opens] : { door(false) } => { door(true) } .";
const STAMP = createHash("sha256").update(OPENS_RULE).digest("hex").slice(0, 8);
const STAMPED_OPENS = [`  *** @stmt D1 @70eabaa0 =${STAMP} the door opens`, `  ${OPENS_RULE}`, ""];
const SKIPS_LOCKED = "  *** @skip @d55f648e locks are another spec's";

function twoStatementModel(...body: string[]): { model: string; spec: string } {
  const folder = mkdtempSync(join(tmpdir(), "spec-proof-report-"));
  const model = join(folder, "spec.maude");

  writeFileSync(join(folder, "spec.md"), ["# Door", "", "- The door opens when someone pushes it.", "- An open door is never locked.", ""].join("\n"));
  writeFileSync(model, ["*** A door.", "*** @spec door spec.md", "mod DOOR is", ...body, "endm", ""].join("\n"));

  return { model, spec: relative(process.cwd(), join(folder, "spec.md")) };
}

describe("linksText", () => {
  it("prints `1 statements carry no model stamp` before the summary for a tag with no stamp", () => {
    expect(linksText(linkSpecs([doorModel("")])).slice(-2)).toEqual(["1 statements carry no model stamp", "1 statements linked"]);
  });

  it("prints no stamp line for a tag with a stamp", () => {
    expect(linksText(linkSpecs([doorModel(" =00000000")])).filter((line) => line.includes("model stamp"))).toEqual([]);
  });

  it("prints the model-changed problem and `1 to fix` for a stale stamp", () => {
    expect(linksText(linkSpecs([doorModel(" =00000000")])).slice(-2)).toEqual([expect.stringContaining("model-changed"), "1 to fix"]);
  });

  it("prints the 1 skipped statement of line 4 with its reason and `1 statements linked, 1 left out`", () => {
    const { model, spec } = twoStatementModel(...STAMPED_OPENS, SKIPS_LOCKED);

    expect(linksText(linkSpecs([model])).slice(-3)).toEqual([
      "1 statement is left out of the model, for the reason given:",
      `  ${spec}:4  "An open door is never locked."  ${model}:7  locks are another spec's`,
      "1 statements linked, 1 left out",
    ]);
  });

  it("prints both skipped statements of lines 3 and 4 and `0 statements linked, 2 left out`", () => {
    const { model, spec } = twoStatementModel("  *** @skip @70eabaa0 pushing is done by hand", SKIPS_LOCKED);

    expect(linksText(linkSpecs([model]))).toEqual([
      "2 statements are left out of the model, each for the reason given:",
      `  ${spec}:3  "The door opens when someone pushes it."  ${model}:4  pushing is done by hand`,
      `  ${spec}:4  "An open door is never locked."  ${model}:5  locks are another spec's`,
      "0 statements linked, 2 left out",
    ]);
  });

  it("prints the left out block after the model-changed problem and before `1 to fix`", () => {
    const { model } = twoStatementModel("  *** @stmt D1 @70eabaa0 =00000000 the door opens", `  ${OPENS_RULE}`, "", SKIPS_LOCKED);

    expect(linksText(linkSpecs([model])).slice(-4)).toEqual([
      expect.stringContaining("model-changed"),
      "1 statement is left out of the model, for the reason given:",
      expect.stringContaining("locks are another spec's"),
      "1 to fix",
    ]);
  });
});
