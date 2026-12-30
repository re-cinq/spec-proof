import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { stepsOf } from "./steps-of.js";
import { stepsText, unusedValues } from "./steps-text.js";

const library = stepsOf({ checkFile: "examples/tutorials/library-settled/check.maude", module: "LIBRARY-SETTLED-CHECK" });

const block = (text: string[], heading: string, length: number): string[] => {
  const at = text.findIndex((line) => line.startsWith(heading));

  return text.slice(at, at + length);
};

describe("stepsText", () => {
  it("lists member-reserves with the variables MEMBER and OTHER in the rules block", () => {
    expect(block(stepsText(library), "rules", 7)).toEqual([
      "rules",
      "  member-borrows             MEMBER",
      "  member-returns             MEMBER",
      "  member-reserves            MEMBER, OTHER",
      "  member-cancels             MEMBER",
      "  holder-collects            MEMBER",
      "  member-asks-for-held-book  MEMBER, OTHER",
    ]);
  });
});

describe("stepsText operators and facts", () => {
  it("lists lend as Member, Soup -> Soup in the operators block", () => {
    expect(stepsText(library)).toContain("  lend                       Member, Soup -> Soup");
  });

  it("lists the facts member, book, reserved and refused on one line", () => {
    expect(block(stepsText(library), "facts", 2)).toEqual(["facts", "  member, book, reserved, refused"]);
  });
});

describe("stepsText steps", () => {
  it("counts the 60 steps of the library in the steps heading", () => {
    expect(stepsText(library)).toContain("steps (60)");
  });

  it("lists member-reserves with what is told after anna borrows and ben reserves", () => {
    expect(stepsText(library)).toContain("  member-reserves            member-borrows(anna), member-reserves(ben, anna)");
  });
});

describe("stepsText never reached", () => {
  const weeks = stepsOf({ checkFile: "src/vitest/fixtures/weeks.maude", module: "WEEKS-CHECK" });
  const dormant = stepsOf({ checkFile: "src/vitest/fixtures/dormant.maude", module: "DORMANT-CHECK" });

  it("says WEEK of note-written is never current, the constant no step notes", () => {
    expect(block(stepsText(weeks), "never reached", 2)).toEqual(["never reached", "  note-written  WEEK is never current"]);
  });

  it("lists { rule: note-written, variable: WEEK, values: [current] } as unused", () => {
    expect(unusedValues(weeks)).toEqual([{ rule: "note-written", variable: "WEEK", values: ["current"] }]);
  });

  it("prints no never reached block for the library, where every member borrows and every rule fires", () => {
    expect({ unused: unusedValues(library), block: stepsText(library).includes("never reached") }).toEqual({ unused: [], block: false });
  });

  it("names the rules of dormant.maude that never fire", () => {
    expect(block(stepsText(dormant), "never reached", 1 + dormant.neverFired.length).slice(1)).toEqual(
      dormant.neverFired.map((label) => expect.stringMatching(new RegExp(`^  ${label} +never fires$`))),
    );
  });
});

const cli = (...parameters: string[]) => spawnSync("npx", ["tsx", "src/cli.ts", ...parameters], { encoding: "utf8" });
const LIBRARY = ["examples/tutorials/library-settled/check.maude", "LIBRARY-SETTLED-CHECK"];

describe("spec-proof steps", () => {
  it("prints the steps text of the library and exits 0", () => {
    const { status, stdout } = cli("steps", ...LIBRARY);

    expect({ status, stdout }).toEqual({ status: 0, stdout: `${stepsText(library).join("\n")}\n` });
  }, 60_000);

  it("prints the library ModelSteps as JSON with --json and exits 0", () => {
    const { status, stdout } = cli("steps", ...LIBRARY, "--json");

    expect({ status, printed: JSON.parse(stdout) }).toEqual({ status: 0, printed: library });
  }, 60_000);
});
