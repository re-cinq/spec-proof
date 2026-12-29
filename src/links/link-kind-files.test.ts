import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { linkSpec } from "./link-spec.js";

const SPEC = ["# Door", "", "- The door opens when someone pushes it.", "- An open door is never locked.", ""].join("\n");

function doorFile(name: string, ...body: string[]): string {
  const folder = mkdtempSync(join(tmpdir(), "spec-proof-kind-links-"));

  writeFileSync(join(folder, "spec.md"), SPEC);
  writeFileSync(join(folder, name), ["*** A door.", "*** @spec door spec.md", "mod DOOR-STATEMENTS is", ...body, "endm", ""].join("\n"));

  return join(folder, name);
}

const NEVER_LOCKED = ["  *** @stmt D2 @d55f648e an open door is never locked", '  eq holds("door:D2", SOUP) = true .'];

describe("linkSpec on a file kind", () => {
  it.each(["spec.statements.maude", "spec.words.maude"])("links D2 of %s to line 4 of its spec as it does in spec.maude", (name) => {
    const [link] = linkSpec(doorFile(name, ...NEVER_LOCKED)).links;

    expect(link).toMatchObject({ statement: "door:D2", spec: { line: 4, hash: "d55f648e" } });
  });
});
