import { describe, expect, it } from "vitest";
import { misspeltRules, tableProblems } from "./check-table.js";
import { noReader, noStart, parameterAmbiguous } from "./messages.js";
import type { ModelSteps } from "./steps-of.js";

const library: ModelSteps = {
  module: "LIBRARY",
  rules: [
    { label: "member-borrows", offers: { MEMBER: "anna" }, declared: {}, left: "", where: "spec.maude, line 1" },
    { label: "member-reserves", offers: { MEMBER: "ben", OTHER: "anna" }, declared: {}, left: "", where: "spec.maude, line 2" },
  ],
  neverFired: ["member-renews"],
  operators: [{ name: "lend", domain: ["Member", "Soup"], range: "Soup" }],
  facts: ["member", "book"],
  starts: [{ name: "library", state: { member: ["anna", "ben"], book: ["onShelf"] } }],
  steps: [],
  states: [],
};

const openLibrary = (members: string[]): string[] => members;
const borrowBook = (member: string): string => member;
const lend = (member: string, state: object): object => ({ member, state });

describe("tableProblems", () => {
  it("finds no problem in a table with start, a rule, an operator and a reader", () => {
    expect(tableProblems(library, { start: openLibrary, "member-borrows": borrowBook, lend }, true)).toEqual([]);
  });

  it('reports the entry "member-borrows" that is undefined', () => {
    expect(tableProblems(library, { start: openLibrary, "member-borrows": undefined }, true)).toEqual([
      {
        key: "member-borrows",
        message: 'The entry "member-borrows" is undefined, and a function is needed.\nCheck the import of the function you meant to put there.',
      },
    ]);
  });

  it('suggests "member-borrows" for the key "member-borows"', () => {
    expect(tableProblems(library, { "member-borows": borrowBook }, false)).toEqual([
      {
        key: "member-borows",
        message:
          '"member-borows" is not a rule or an operator of the model LIBRARY.\nThe nearest name is "member-borrows". Run "spec-proof steps" to list all of them.',
      },
    ]);
  });

  it('reports the parameter "who" of reserveBook once although "why" matches nothing too', () => {
    const reserveBook = (who: string, why: string): string => who + why;

    expect(tableProblems(library, { start: openLibrary, "member-reserves": reserveBook }, true)).toEqual([
      {
        key: "member-reserves",
        message:
          'reserveBook has a parameter "who".\nThe rule "member-reserves" offers these values: MEMBER ("ben"), OTHER ("anna").\nRename the parameter to member or other, or wrap the function: (member, other) => reserveBook(member, other).',
      },
    ]);
  });

  it("finds no problem in a rule function with 1 parameter for 2 variables", () => {
    expect(tableProblems(library, { start: openLibrary, "member-reserves": borrowBook }, true)).toEqual([]);
  });

  it('asks to wrap a destructured borrowBook for the rule "member-borrows"', () => {
    const borrow = ({ member }: { member: string }): string => member;

    expect(tableProblems(library, { start: openLibrary, "member-borrows": borrow }, true)).toEqual([
      {
        key: "member-borrows",
        message:
          'The parameters of borrow cannot be matched by name, because the first one is destructured.\nThe rule "member-borrows" offers these values: MEMBER.\nWrap the function: (member) => borrow({ member }).',
      },
    ]);
  });

  it("lists the start facts for a destructured start function", () => {
    const open = ({ members }: { members: string[] }): string[] => members;

    expect(tableProblems(library, { start: open }, true)).toEqual([
      {
        key: "start",
        message:
          'The parameters of open cannot be matched by name, because the first one is destructured.\nThe start state of the model has these facts: member (["anna", "ben"]), book (["onShelf"]).\nWrap the function: (members) => open({ members }).',
      },
    ]);
  });

  it('reports the parameter "people" of a start function', () => {
    const open = (people: string[]): string[] => people;

    expect(tableProblems(library, { start: open }, true)).toEqual([
      {
        key: "start",
        message:
          'open has a parameter "people".\nThe start state of the model has these facts: member (["anna", "ben"]), book (["onShelf"]).\nRename the parameter to members or book, or wrap the function: (members) => open(members).',
      },
    ]);
  });

  it('reports that a lend of 1 argument does not fit the operator "lend" of 2', () => {
    expect(tableProblems(library, { lend: borrowBook }, false)).toEqual([
      {
        key: "lend",
        message: 'borrowBook takes 1 argument.\nThe operator "lend" of the model takes 2: a Member and a state.\nGive a function of 2 arguments, in that order.',
      },
    ]);
  });

  it('asks for a "start" function when the table has a rule and no start', () => {
    expect(tableProblems(library, { "member-borrows": borrowBook }, true)).toEqual([
      {
        key: "start",
        message:
          'The table tests the rules of the model and has no "start" function.\nThe start state of the model has these facts: member, book.\nAdd start: a function that puts your system into that state.',
      },
    ]);
  });

  it('asks for a reader under the key "the reader" when the table has a rule and none is given', () => {
    expect(tableProblems(library, { start: openLibrary, "member-borrows": borrowBook }, false)).toEqual([
      {
        key: "the reader",
        message:
          "The table tests the rules of the model, and no function to read the state was given.\nThe model keeps these facts: member, book.\nGive a third argument to testModel: a function that returns the facts your system holds, each as a list.",
      },
    ]);
  });

  it("needs neither start nor reader for a table with only the operator lend", () => {
    expect(tableProblems(library, { lend }, false)).toEqual([]);
  });

  it('reports that "member-renews" never fires, and not that it is no rule', () => {
    expect(tableProblems(library, { "member-renews": borrowBook }, false)).toEqual([
      {
        key: "member-renews",
        message:
          '"member-renews" is a rule of the model LIBRARY, and it never fires from a start.\nNo step of the model uses it, so nothing can be tested for it.\nRemove the entry "member-renews" from the table, or change the model so that the rule can fire.',
      },
    ]);
  });

  it("wraps a reserve of the parameters who and whom with both member and other", () => {
    const reserve = (who: string, whom: string): string => who + whom;

    expect(tableProblems(library, { start: openLibrary, "member-reserves": reserve }, true)).toEqual([
      {
        key: "member-reserves",
        message:
          'reserve has a parameter "who".\nThe rule "member-reserves" offers these values: MEMBER ("ben"), OTHER ("anna").\nRename the parameter to member or other, or wrap the function: (member, other) => reserve(member, other).',
      },
    ]);
  });

  it("finds no problem in a start function with members for the fact member", () => {
    expect(tableProblems(library, { start: (members: string[], book: string[]) => [members, book] }, true)).toEqual([]);
  });

  it('reports only the undefined entry under "start" when start is undefined and a rule is given', () => {
    expect(tableProblems(library, { start: undefined, "member-borrows": borrowBook }, true)).toEqual([
      {
        key: "start",
        message: 'The entry "start" is undefined, and a function is needed.\nCheck the import of the function you meant to put there.',
      },
    ]);
  });
});

describe("tableProblems for a table without a rule key", () => {
  it('asks for a reader when the table has only "start"', () => {
    expect(tableProblems(library, { start: openLibrary }, false)).toEqual([{ key: "the reader", message: noReader(["member", "book"]) }]);
  });

  it('asks for a "start" function when the table has only lend and a reader is given', () => {
    expect(tableProblems(library, { lend }, true)).toEqual([{ key: "start", message: noStart(["member", "book"]) }]);
  });
});

describe("tableProblems for a parameter that fits two names", () => {
  const rules = [{ label: "member-reserves", offers: { memberID: "ben", memberId: "anna" }, declared: {}, left: "", where: "" }];
  const reserveFor = (memberid: string): string => memberid;

  it("reports the parameter memberid of reserveFor when the rule offers memberID and memberId", () => {
    expect(tableProblems({ ...library, rules }, { start: openLibrary, "member-reserves": reserveFor }, true)).toEqual([
      { key: "member-reserves", message: parameterAmbiguous("reserveFor", "memberid", ["memberID", "memberId"]) },
    ]);
  });
});

describe("misspeltRules", () => {
  it.each([
    ["member-borows", 1],
    ["member-borow", 2],
  ])('names member-borrows for the unknown key "%s", %i edits away', (key) => {
    expect(misspeltRules(library, { [key]: borrowBook })).toEqual(new Set(["member-borrows"]));
  });

  it.each([
    ["member-borr", 3],
    ["helper", 8],
  ])('names no rule for the unknown key "%s", %i or more edits from each', (key) => {
    expect(misspeltRules(library, { [key]: borrowBook })).toEqual(new Set());
  });
});
