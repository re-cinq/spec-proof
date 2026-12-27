import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { agreeModels } from "./agree-models.js";
import { fixModels } from "./fix-links.js";
import { linkSpec } from "./link-spec.js";

const sha8 = (text: string): string => createHash("sha256").update(text).digest("hex").slice(0, 8);
const RULE = "rl [door-opens] : { door(false) } => { door(true) } .";

function doorModel(tag: string): string {
  const folder = mkdtempSync(join(tmpdir(), "spec-proof-agree-"));

  writeFileSync(join(folder, "spec.md"), ["# Door", "", "- The door opens when someone pushes it.", ""].join("\n"));
  writeFileSync(join(folder, "spec.maude"), ["*** A door.", "*** @spec door spec.md", "mod DOOR is", `  ${tag}`, `  ${RULE} *** shut to open`, "endm", ""].join("\n"));

  return join(folder, "spec.maude");
}
const tagLine = (file: string): string => readFileSync(file, "utf8").split("\n")[3] ?? "";

describe("agreeModels", () => {
  it("writes =hash of the rule between the spec hash and the words of a tag with no model stamp", () => {
    const file = doorModel("*** @stmt D1 @70eabaa0 the door opens");

    agreeModels([file]);

    expect(tagLine(file)).toEqual(`  *** @stmt D1 @70eabaa0 =${sha8(RULE)} the door opens`);
  });

  it("refreshes a model stamp that no longer matches the rule under its tag", () => {
    const file = doorModel("*** @stmt D1 @70eabaa0 =00000000 the door opens");

    agreeModels([file]);

    expect(linkSpec(file).problems).toEqual([]);
  });

  it("writes the stamp of a tag that carries no words", () => {
    const file = doorModel("*** @stmt D1 @70eabaa0");

    agreeModels([file]);

    expect(tagLine(file)).toEqual(`  *** @stmt D1 @70eabaa0 =${sha8(RULE)}`);
  });

  it("leaves a tag that still cites @L3 as it is, since its spec hash is not stamped yet", () => {
    const file = doorModel("*** @stmt D1 @L3 the door opens");

    agreeModels([file]);

    expect(tagLine(file)).toEqual("  *** @stmt D1 @L3 the door opens");
  });
});

describe("fixModels and the model stamp", () => {
  it("writes no model stamp on a tag without one", () => {
    const file = doorModel("*** @stmt D1 @L3 the door opens");

    fixModels([file]);

    expect(tagLine(file)).toEqual("  *** @stmt D1 @70eabaa0 the door opens");
  });

  it("keeps the stale model stamp =00000000 of a tag", () => {
    const file = doorModel("*** @stmt D1 @70eabaa0 =00000000 the door opens");

    fixModels([file]);

    expect(tagLine(file)).toEqual("  *** @stmt D1 @70eabaa0 =00000000 the door opens");
  });

  it("stamps @L3 and keeps the model stamp of a tag that has both", () => {
    const file = doorModel("*** @stmt D1 @L3 =00000000 the door opens");

    fixModels([file]);

    expect(tagLine(file)).toEqual("  *** @stmt D1 @70eabaa0 =00000000 the door opens");
  });
});
