import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { instruction, layOutWorkspace } from "./converter.js";

describe("layOutWorkspace", () => {
  it("puts the kernel, the convert-spec skill and the library example into an empty folder", () => {
    const folder = mkdtempSync(join(tmpdir(), "spec-proof-workspace-"));

    expect(layOutWorkspace(folder)).toEqual([join(folder, "kernel"), join(folder, "skills"), join(folder, "examples", "library")]);
    expect(["kernel/all.maude", "skills/convert-spec/SKILL.md", "examples/library/check.maude"].map((file) => existsSync(join(folder, file)))).toEqual([true, true, true]);
  });

  it("refuses the folder /no/such/place with no such folder: /no/such/place", () => {
    expect(() => layOutWorkspace("/no/such/place")).toThrow(new Error("no such folder: /no/such/place"));
  });
});

describe("instruction", () => {
  it("names specs/gate/spec.md, its two model files and the skill for the spec gate", () => {
    expect(instruction("gate")).toEqual(
      "Read skills/convert-spec/SKILL.md and follow it to convert specs/gate/spec.md into specs/gate/spec.maude and specs/gate/check.maude. The command spec-proof is on the path. Work only inside this folder.",
    );
  });

  it("is the prompt of the agent file with {spec} filled in", () => {
    const prompt = readFileSync(new URL("../../agents/convert-spec.md", import.meta.url), "utf8").split("---\n").at(-1)?.trim();

    expect(prompt?.replaceAll("{spec}", "gate")).toEqual(instruction("gate"));
  });
});
