import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { fixAdvice, fixInstruction } from "./fix-advice.js";

const TASK =
  'Read skills/convert-spec/SKILL.md, above all its section "Tags: the link to the spec". Then fix everything this command reports: spec-proof links specs/gate/spec.maude. Edit the models and never a spec, keep each model saying what its spec says, and run the command again after every edit until it reports nothing to fix. The command spec-proof is on the path. Work only inside this folder.';
const links = { command: "spec-proof links specs/gate/spec.maude", fixCommand: "spec-proof links --fix specs/gate/spec.maude", section: "Tags: the link to the spec" };
const AGENT_STEPS = [
  "    1. Lay out what the skill reads, unless skills/, kernel/ and examples/library/ are in this folder already:",
  "         spec-proof workspace .",
  "    2. Give the agent this task:",
  `         ${TASK}`,
];

describe("fixInstruction", () => {
  it("names the skill, the section and the command for links on specs/gate/spec.maude", () => {
    expect(fixInstruction(links.command, links.section)).toEqual(TASK);
  });

  it.each(["Tags: the link to the spec", "What the linter insists on"])("names the section %s, which the skill has", (section) => {
    expect(readFileSync(new URL("../../skills/convert-spec/SKILL.md", import.meta.url), "utf8").split("\n")).toContain(`## ${section}`);
  });
});

describe("fixAdvice", () => {
  it("prints nothing for 0 findings", () => {
    expect(fixAdvice({ ...links, total: 0, settledByFix: 0 })).toEqual([]);
  });

  it("prints only the fix command when --fix settles 2 of 2", () => {
    expect(fixAdvice({ ...links, total: 2, settledByFix: 2 })).toEqual([
      "",
      "How to fix this",
      "  This command settles what needs no judgement (2 of 2):",
      "    spec-proof links --fix specs/gate/spec.maude",
    ]);
  });

  it("prints the fix command and the task for an agent when --fix settles 2 of 5", () => {
    expect(fixAdvice({ ...links, total: 5, settledByFix: 2 })).toEqual([
      "",
      "How to fix this",
      "  This command settles what needs no judgement (2 of 5):",
      "    spec-proof links --fix specs/gate/spec.maude",
      "  What is left (3 of 5) takes judgement, so no command fixes it. An agent fixes it with the convert-spec skill:",
      ...AGENT_STEPS,
    ]);
  });

  it("prints only the task for an agent when --fix settles 0 of 3", () => {
    expect(fixAdvice({ ...links, total: 3, settledByFix: 0 })).toEqual([
      "",
      "How to fix this",
      "  No command can fix this, because it takes judgement. An agent fixes it with the convert-spec skill:",
      ...AGENT_STEPS,
    ]);
  });
});
