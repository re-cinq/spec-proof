import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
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
});
