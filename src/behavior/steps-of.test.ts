import { cpSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { applicationsOf, stepsOf } from "./steps-of.js";

const LIBRARY = { checkFile: "examples/tutorials/library-settled/check.maude", module: "LIBRARY-SETTLED-CHECK" };
const library = stepsOf(LIBRARY);
const START = { member: ["anna", "ben"], book: ["onShelf"] };
const lend = { name: "lend", domain: ["Member", "Soup"], range: "Soup" };

describe("stepsOf the library", () => {
  it('starts with member ["anna", "ben"] and book ["onShelf"]', () => {
    expect(library.starts).toEqual([{ name: "library", state: START }]);
  });

  it("gives 60 steps", () => {
    expect(library.steps.length).toEqual(60);
  });

  it('gives member-borrows(anna) first, expecting book [{ lentTo: "anna" }]', () => {
    expect(library.steps[0]).toEqual({
      start: "library",
      given: START,
      path: [{ rule: "member-borrows", values: { MEMBER: "anna" } }],
      expected: { member: ["anna", "ben"], book: [{ lentTo: "anna" }] },
      told: "member-borrows(anna)",
    });
  });

  it('reaches book [{ heldFor: "ben" }] by the 3 calls borrow anna, reserve ben with anna, return anna', () => {
    expect(library.steps.find(({ told }) => told === "member-borrows(anna), member-reserves(ben, anna), member-returns(anna)")).toMatchObject({
      path: [
        { rule: "member-borrows", values: { MEMBER: "anna" } },
        { rule: "member-reserves", values: { MEMBER: "ben", OTHER: "anna" } },
        { rule: "member-returns", values: { MEMBER: "anna" } },
      ],
      expected: { member: ["anna", "ben"], book: [{ heldFor: "ben" }], reserved: ["ben"] },
    });
  });

  it("locates member-returns in lending/spec.maude, line 30", () => {
    expect(library.rules.find(({ label }) => label === "member-returns")).toEqual({
      label: "member-returns",
      offers: { MEMBER: "anna" },
      declared: { MEMBER: ["anna", "ben"] },
      left: "{ book(lentTo(MEMBER)) SOUP }",
      where: "examples/library/lending/spec.maude, line 30",
    });
  });

  it("lists the operators without lendingSaid and reservationsSaid, which give Sayings", () => {
    expect(library.operators.map(({ name }) => name)).toEqual(["called", "lend", "giveBack", "anyReserved", "release", "askFor"]);
  });

  it("finds no rule that never fires", () => {
    expect(library.neverFired).toEqual([]);
  });
});

describe("stepsOf the dormant lamp", () => {
  it("names lamp-is-mended as the rule that never fires and lamp-lights as the only rule with steps", () => {
    const { rules, neverFired } = stepsOf({ checkFile: "src/vitest/fixtures/dormant.maude", module: "DORMANT-CHECK" });

    expect({ rules: rules.map(({ label }) => label), neverFired }).toEqual({ rules: ["lamp-lights"], neverFired: ["lamp-is-mended"] });
  });
});

describe("stepsOf the lamp with two rules on one arc", () => {
  it("gives the steps switch-pressed() and timer-fires() and no rule that never fires", () => {
    const { steps, neverFired } = stepsOf({ checkFile: "src/check/fixtures/lamp.maude", module: "LAMP-CHECK" });

    expect({ told: steps.map(({ told }) => told), neverFired }).toEqual({ told: ["switch-pressed()", "timer-fires()"], neverFired: [] });
  });
});

describe("stepsOf a self-loop on the tokens a and b", () => {
  it("gives the two steps touch(a) and touch(b)", () => {
    const { steps } = stepsOf({ checkFile: "src/vitest/fixtures/touch.maude", module: "TOUCH-CHECK" });
    const both = { token: ["a", "b"] };

    expect(steps).toEqual([
      { start: "touch", given: both, path: [{ rule: "touch", values: { TOKEN: "a" } }], expected: both, told: "touch(a)" },
      { start: "touch", given: both, path: [{ rule: "touch", values: { TOKEN: "b" } }], expected: both, told: "touch(b)" },
    ]);
  });
});

describe("stepsOf choices leading to the facts open and open(true)", () => {
  it("gives choose(anna) and choose(ben), one for each state", () => {
    const { steps } = stepsOf({ checkFile: "src/vitest/fixtures/choice.maude", module: "CHOICE-CHECK" });

    expect(steps.map(({ told }) => told).sort()).toEqual(["choose(anna)", "choose(ben)"]);
  });
});

describe("applicationsOf same over the constants t0 to t200", () => {
  it("gives 201 applications, the last same(t200) expecting t200", () => {
    const applications = applicationsOf({ checkFile: "src/vitest/fixtures/many.maude", module: "MANY-CHECK" }, { name: "same", domain: ["Ticket"], range: "Ticket" });

    expect({ count: applications.length, last: applications.at(-1) }).toEqual({
      count: 201,
      last: { operator: "same", args: ["t200"], expected: "t200", told: "same(t200)" },
    });
  });
});

describe("applicationsOf lit over a State", () => {
  const LIT = { checkFile: "src/vitest/fixtures/lit.maude", module: "LIT-CHECK" };

  it("passes { lamp(false) } and { lamp(true) } with their braces, expecting false and true", () => {
    expect(applicationsOf(LIT, { name: "lit", domain: ["State"], range: "Bool" })).toEqual([
      { operator: "lit", args: [{ lamp: [false] }], expected: false, told: "lit({lamp(false)})" },
      { operator: "lit", args: [{ lamp: [true] }], expected: true, told: "lit({lamp(true)})" },
    ]);
  });

  it("throws that Maude could not reduce unlit({lamp(false)}) for the operator unlit the model lacks", () => {
    expect(() => applicationsOf(LIT, { name: "unlit", domain: ["State"], range: "Bool" })).toThrow(/^Maude could not reduce unlit\(\{lamp\(false\)\}\) in LIT-CHECK/);
  });
});

describe("stepsOf a model that does not load", () => {
  it("throws that BROKEN-CHECK did not load, with the warning of Maude about Membre", () => {
    expect(() => stepsOf({ checkFile: "src/vitest/fixtures/broken.maude", module: "BROKEN-CHECK" })).toThrow(
      /^The model BROKEN-CHECK did not load\.\nWarning: "broken\.maude", line 5 .*Membre\.\nRun "spec-proof lint --load" on it first\.$/,
    );
  });

  it("throws that the misspelt module LIBRARY-SETLED-CHECK did not load", () => {
    expect(() => stepsOf({ ...LIBRARY, module: "LIBRARY-SETLED-CHECK" })).toThrow(/^The model LIBRARY-SETLED-CHECK did not load\.\nWarning: .*no module LIBRARY-SETLED-CHECK/);
  });
});

describe("applicationsOf lend", () => {
  const applications = applicationsOf(LIBRARY, lend);

  it('gives 8 applications, the first lending the book of the start state to "anna"', () => {
    expect({ count: applications.length, first: applications[0] }).toEqual({
      count: 8,
      first: {
        operator: "lend",
        args: ["anna", START],
        expected: { member: ["anna", "ben"], book: [{ lentTo: "anna" }] },
        told: "lend(Member.anna, member(Member.anna) member(Member.ben) book(Shelf.onShelf))",
      },
    });
  });

  it("leaves out every state with the book off the shelf, where lend is not defined", () => {
    expect([...new Set(applications.map(({ args }) => JSON.stringify((args[1] as typeof START).book)))]).toEqual(['["onShelf"]']);
  });
});

describe("stepsOf a rule that fires in as many ways as the facts split in two", () => {
  it("gives the one step split() for 10 facts, which split in 1024 ways", () => {
    const { steps } = stepsOf({ checkFile: "src/vitest/fixtures/split-ten.maude", module: "SPLIT-TEN-CHECK" });

    expect(steps.map(({ told }) => told)).toEqual(["split()"]);
  }, 120_000);

  it("refuses a rule that fires in 1344 ways on 7 tokens, naming the rule split", () => {
    expect(() => stepsOf({ checkFile: "src/vitest/fixtures/split-pairs.maude", module: "SPLIT-PAIRS-CHECK" })).toThrow(
      new Error("The rule split fires on one state in more than 1024 ways, too many to list"),
    );
  }, 120_000);
});

describe("stepsOf a model that loads its own copy of the kernel", () => {
  it("lists the operator lit and no operator of the kernel", () => {
    const project = mkdtempSync(join(tmpdir(), "spec-proof-own-kernel-"));
    const model = readFileSync("src/vitest/fixtures/lit.maude", "utf8").replace("load spec-proof.maude", "load kernel/all.maude");

    cpSync("kernel", join(project, "kernel"), { recursive: true });
    writeFileSync(join(project, "check.maude"), model);

    expect(stepsOf({ checkFile: join(project, "check.maude"), module: "LIT-CHECK" }).operators.map(({ name }) => name)).toEqual(["lit"]);
  });
});

describe("stepsOf a model in a project file called screen.maude beside a spec-proof.maude loader", () => {
  it("lists the operator lit, since the file only shares its name with a kernel file", () => {
    const project = mkdtempSync(join(tmpdir(), "spec-proof-own-screen-"));

    writeFileSync(join(project, "spec-proof.maude"), "load all.maude\n");
    writeFileSync(join(project, "screen.maude"), readFileSync("src/vitest/fixtures/lit.maude", "utf8"));

    expect(stepsOf({ checkFile: join(project, "screen.maude"), module: "LIT-CHECK" }).operators.map(({ name }) => name)).toEqual(["lit"]);
  });
});
