import { beforeAll, describe, expect, it } from "vitest";
import {
  factsNotRead,
  forbiddenStepChanged,
  maudeRequired,
  noReader,
  noStart,
  notAsked,
  nothingRead,
  placeholder,
  requestUnknown,
  startMismatch,
  stepNotCompared,
} from "../behavior/messages.js";
import { stepsOf } from "../behavior/steps-of.js";
import { countsOf, LIBRARY, runCases, type CaseReport } from "./fixtures/run-cases.js";

let reports: Map<string, CaseReport>;

const isRefusal = ({ name }: CaseReport["tests"][number]): boolean => name.includes(" > refuses ");

/** The tests of a case that replay what the model allows; the calls it forbids are counted apart, by refusalsOf. */
const testsOf = (caseName: string): CaseReport["tests"] => (reports.get(caseName)?.tests ?? []).filter((test) => !isRefusal(test));

const refusalsOf = (caseName: string): CaseReport["tests"] => (reports.get(caseName)?.tests ?? []).filter(isRefusal);

const statusesOf = (tests: CaseReport["tests"]): Array<{ name: string; status: string }> => tests.map(({ name, status }) => ({ name, status }));

const withStatus = (caseName: string, wanted: string): CaseReport["tests"] => testsOf(caseName).filter(({ status }) => status === wanted);

const failuresOf = (caseName: string): Array<{ name: string; message: string | undefined }> =>
  withStatus(caseName, "failed").map(({ name, errors }) => ({ name, message: errors[0]?.message }));

const under = (name: string): string => `LIBRARY-SETTLED-CHECK > ${name}`;

const oneStepAfter = (rule: string, told: string): string => under(`${rule} > ${told}`);

const FIRST_BORROW = oneStepAfter("member-borrows", "member-borrows(anna)");
const RETURN_TO_BEN = "member-borrows(anna), member-reserves(ben, anna), member-returns(anna)";

beforeAll(() => {
  reports = runCases({});
}, 120_000);

describe("testModel with the functions of library.ts", () => {
  it("passes the 60 steps and the facts test with 0 failed, 0 skipped and 0 todo", () => {
    expect(countsOf(testsOf("correct"))).toEqual({ passed: 61, failed: 0, skipped: 0, todo: 0 });
  });
});

describe("testModel with a mutant of the library", () => {
  it("fails member-returns(anna) with book expected [{ heldFor: \"ben\" }] when returnBook shelves a reserved book", () => {
    expect(failuresOf("shelves-reserved")[0]).toEqual({
      name: oneStepAfter("member-returns", RETURN_TO_BEN),
      message: [
        `after returnToShelf("anna"), in step 3 of 3: ${RETURN_TO_BEN}`,
        "",
        "  book",
        '    the model expects   [{ heldFor: "ben" }]',
        '    the code has        ["onShelf"]',
        "",
        "  member, reserved and refused are the same on both sides.",
        '  The model\'s rule for this step is "member-returns", in examples/library/lending/spec.maude, line 30.',
      ].join("\n"),
    });
  });

  it("fails exactly the member-returns steps that end with a reservation when returnBook shelves a reserved book", () => {
    const reservedReturns = stepsOf(LIBRARY)
      .steps.filter(({ path, expected }) => path.at(-1)?.rule === "member-returns" && expected.reserved !== undefined)
      .map(({ told }) => oneStepAfter("member-returns", told));

    expect({
      counts: countsOf(testsOf("shelves-reserved")),
      returns: failuresOf("shelves-reserved").map(({ name }) => name).filter((name) => name.startsWith(under("member-returns >"))),
    }).toEqual({ counts: { passed: 49, failed: 12, skipped: 0, todo: 0 }, returns: reservedReturns });
  });

  it("fails all 60 steps with the start message when start ignores its members", () => {
    const failures = failuresOf("ignores-members");

    expect({
      counts: countsOf(testsOf("ignores-members")),
      firstLines: [...new Set(failures.map(({ message }) => message?.split("\n")[0]))],
      first: failures[0],
    }).toEqual({
      counts: { passed: 1, failed: 60, skipped: 0, todo: 0 },
      firstLines: ['after openEmptyLibrary(["anna", "ben"]) the code must be in the start state of the model'],
      first: {
        name: FIRST_BORROW,
        message: startMismatch(
          'openEmptyLibrary(["anna", "ben"])',
          { member: ["anna", "ben"], book: ["onShelf"] },
          { member: [], book: ["onShelf"], reserved: [], refused: [] },
        ),
      },
    });
  });

  it("fails member-returns(anna) with stepThrew and the cause \"the shelf is locked\" when returnBook throws", () => {
    const thrown = withStatus("return-throws", "failed").filter(({ name }) => name === oneStepAfter("member-returns", "member-borrows(anna), member-returns(anna)"));

    expect(thrown.map(({ errors }) => errors[0])).toEqual([
      {
        message:
          'returnToLockedShelf("anna") threw in step 2 of 2: member-borrows(anna), member-returns(anna).\nThe model allows this step, so the code must not refuse it.',
        cause: "the shelf is locked",
      },
    ]);
  });
});

describe("testModel with a table that does not fit the model", () => {
  it("lists the todo of member-reserves and of the steps that need it, with 0 failed, when the table leaves it out", () => {
    const todos = withStatus("rule-left-out", "todo").map(({ name }) => name);

    expect({ counts: countsOf(testsOf("rule-left-out")), ruleTodo: todos[0], stepTodo: todos.find((name) => name.includes("member-returns(anna), member-asks")) }).toEqual({
      counts: { passed: 5, failed: 0, skipped: 0, todo: 49 },
      ruleTodo: under("member-reserves: no function is given for this rule"),
      stepTodo: expect.stringMatching(/: the way there needs the rule member-reserves$/),
    });
  });

  it("fails one test named member-borows with the nearest name member-borrows", () => {
    expect(failuresOf("misspelt-key")).toEqual([
      {
        name: under("member-borows"),
        message:
          '"member-borows" is not a rule or an operator of the model LIBRARY-SETTLED-CHECK.\nThe nearest name is "member-borrows". Run "spec-proof steps" to list all of them.',
      },
    ]);
  });

  it('fails one test named member-reserves and runs no step of that rule for the parameter "who"', () => {
    expect({
      failures: failuresOf("parameter-who"),
      reserveSteps: testsOf("parameter-who").filter(({ name }) => name.startsWith(under("member-reserves >"))),
    }).toEqual({
      failures: [
        {
          name: under("member-reserves"),
          message: [
            'reserveFor has a parameter "who".',
            'The rule "member-reserves" offers these values: MEMBER ("ben"), OTHER ("anna").',
            "Rename the parameter to member or other, or wrap the function: (member) => reserveFor(member).",
          ].join("\n"),
        },
      ],
      reserveSteps: [],
    });
  });

  it('fails one test named "start" when the table has no start', () => {
    expect(failuresOf("no-start")).toEqual([{ name: under("start"), message: noStart(["member", "book"]) }]);
  });

  it('fails one test named "the reader" when no reader is given', () => {
    expect(failuresOf("no-reader")).toEqual([{ name: under("the reader"), message: noReader(["member", "book", "reserved", "refused"]) }]);
  });

  it('fails with readerUnknownName when the reader returns "books"', () => {
    expect(failuresOf("reader-books")[1]).toEqual({
      name: FIRST_BORROW,
      message: 'readBooks returned "books".\nThe facts of the model are: member, book, reserved, refused.\nRename the key to book.',
    });
  });

  it('fails with readerNotAList when the reader returns book: "onShelf"', () => {
    expect(failuresOf("reader-one-book")[1]).toEqual({
      name: FIRST_BORROW,
      message: 'readOneBook returned book: "onShelf", and a list is needed, since a fact can occur several times.\nReturn book: ["onShelf"].',
    });
  });
});

describe("testModel with a table of operators only", () => {
  it("passes the lend and giveBack tests with 0 todo and no reader", () => {
    expect(countsOf(testsOf("operators-only"))).toEqual({ passed: 24, failed: 0, skipped: 0, todo: 0 });
  });

  it("passes the 8 lend tests when lend returns reserved: [] and refused: [] where the model has no such fact", () => {
    expect(countsOf(testsOf("empty-lists"))).toEqual({ passed: 8, failed: 0, skipped: 0, todo: 0 });
  });

  it("fails 8 lend tests with resultMismatch when lend returns the state unchanged", () => {
    expect({ counts: countsOf(testsOf("wrong-result")), first: failuresOf("wrong-result")[0]?.message }).toEqual({
      counts: { passed: 0, failed: 8, skipped: 0, todo: 0 },
      first: [
        'lend("anna", { member: ["anna", "ben"], book: ["onShelf"] }) returned another value than the model reduces it to',
        "",
        '    the model expects   { member: ["anna", "ben"], book: [{ lentTo: "anna" }] }',
        '    the code returned   { member: ["anna", "ben"], book: ["onShelf"] }',
        "",
        "  Make the function return what the model expects.",
      ].join("\n"),
    });
  });
});

describe("testModel with what is still missing", () => {
  it("skips the 56 steps that reach notWrittenYet() in member-reserves with the placeholder note", () => {
    expect({ counts: countsOf(testsOf("not-written")), notes: [...new Set(withStatus("not-written", "skipped").map(({ note }) => note))] }).toEqual({
      counts: { passed: 5, failed: 0, skipped: 56, todo: 0 },
      notes: [placeholder("member-reserves")],
    });
  });

  it('skips "facts the code does not read" naming refused when the reader leaves it out', () => {
    expect(withStatus("reader-without-refused", "skipped").map(({ name, note }) => ({ name, note }))[0]).toEqual({
      name: under("facts the code does not read"),
      note: factsNotRead("readWithoutRefused", ["member", "book", "reserved", "refused"], ["refused"]),
    });
  });

  it("skips the 4 steps that change only refused, and passes the other 56, when the reader leaves refused out", () => {
    const uncompared = withStatus("reader-without-refused", "skipped").slice(1);

    expect({
      counts: countsOf(testsOf("reader-without-refused")),
      rules: [...new Set(uncompared.map(({ name }) => name.split(" > ")[1]))],
      notes: [...new Set(uncompared.map(({ note }) => note))],
    }).toEqual({
      counts: { passed: 56, failed: 0, skipped: 5, todo: 0 },
      rules: ["member-asks-for-held-book"],
      notes: [stepNotCompared("readWithoutRefused", ["refused"])],
    });
  });
});

describe("testModel on the check file", () => {
  it('fails one test "the model loads" with the warnings of Maude for broken.maude', () => {
    const [failure, ...others] = failuresOf("broken-model");

    expect({ name: failure?.name, others }).toEqual({ name: "BROKEN-CHECK > the model loads", others: [] });
    expect(failure?.message?.split("\n")).toEqual([
      "The model BROKEN-CHECK did not load.",
      expect.stringMatching(/^Warning: "broken\.maude", line 5 .*Membre/),
      'Run "spec-proof lint --load" on it first.',
    ]);
  });

  it("passes the 60 steps with checkFile given as a URL beside the case file", () => {
    expect(countsOf(testsOf("check-file-url"))).toEqual({ passed: 61, failed: 0, skipped: 0, todo: 0 });
  });
});

describe("testModel without Maude", () => {
  it('skips one test "skipped, Maude not found (set MAUDE)" with MAUDE=/nonexistent', () => {
    const tests = runCases({ MAUDE: "/nonexistent" }, ["correct.case"]).get("correct")?.tests;

    expect(tests?.map(({ name, status }) => ({ name, status }))).toEqual([{ name: under("skipped, Maude not found (set MAUDE)"), status: "skipped" }]);
  }, 60_000);

  it('fails the run with "spec-proof is required here" with SPEC_PROOF_REQUIRED=1', () => {
    const report = runCases({ MAUDE: "/nonexistent", SPEC_PROOF_REQUIRED: "1" }, ["correct.case"]).get("correct");

    expect(report).toEqual({ name: "correct", tests: [], errors: [maudeRequired("/nonexistent")] });
  }, 60_000);
});

describe("testModel with a reader that leaves facts out", () => {
  it("fails exactly the steps that expect refused entries when the reader drops refused once it has entries", () => {
    const refusing = stepsOf(LIBRARY)
      .steps.filter(({ expected }) => expected.refused !== undefined)
      .map(({ path, told }) => oneStepAfter(path.at(-1)?.rule ?? "", told));

    expect({
      failed: failuresOf("reader-drops-refused").map(({ name }) => name).sort(),
      emptyInTheCode: failuresOf("reader-drops-refused").every(({ message }) => message?.includes("the code has        []")),
    }).toEqual({ failed: refusing.sort(), emptyInTheCode: true });
  });

  it("fails the same steps when the reader hands back one object and deletes refused from it", () => {
    expect(failuresOf("reader-live-object").map(({ name }) => name).sort()).toEqual(failuresOf("reader-drops-refused").map(({ name }) => name).sort());
  });

  it('fails "facts the code does not read" with nothingRead when the reader returns {}', () => {
    expect(failuresOf("reader-nothing").filter(({ name }) => name === under("facts the code does not read"))).toEqual([
      { name: under("facts the code does not read"), message: nothingRead("readNothing", ["member", "book", "reserved", "refused"]) },
    ]);
  });
});

describe("testModel with a project function that changes its argument", () => {
  it('fails all 60 steps with the start message when start pushes "cleo" into the members it was given', () => {
    const failures = failuresOf("mutating-start");

    expect({ counts: countsOf(testsOf("mutating-start")), first: failures[0] }).toEqual({
      counts: { passed: 1, failed: 60, skipped: 0, todo: 0 },
      first: {
        name: FIRST_BORROW,
        message: startMismatch(
          'openWithCleo(["anna", "ben"])',
          { member: ["anna", "ben"], book: ["onShelf"] },
          { member: ["anna", "ben", "cleo"], book: ["onShelf"], reserved: [], refused: [] },
        ),
      },
    });
  });
});

describe("testModel with operators that return the two members of a pair in the wrong order", () => {
  const failedNames = (operator: string): string[] => failuresOf("pair-swapped").map(({ name }) => name).filter((name) => name.startsWith(`PAIR-CHECK > ${operator} >`));

  it("fails swap(anna, ben) and swap(ben, anna) when swap returns the pair unswapped", () => {
    expect(failedNames("swap")).toEqual(["PAIR-CHECK > swap > swap(anna, ben)", "PAIR-CHECK > swap > swap(ben, anna)"]);
  });

  it("fails meet(anna, ben) and meet(ben, anna) when meet returns a state with the two arguments of met reversed", () => {
    expect(failedNames("meet")).toEqual(["PAIR-CHECK > meet > meet(anna, ben)", "PAIR-CHECK > meet > meet(ben, anna)"]);
  });
});

describe("testModel with a table of start and a reader only", () => {
  it("lists one todo for each rule of the library, with 1 passed facts test and 0 failed", () => {
    expect({ counts: countsOf(testsOf("start-only")), todos: withStatus("start-only", "todo").map(({ name }) => name) }).toEqual({
      counts: { passed: 1, failed: 0, skipped: 0, todo: stepsOf(LIBRARY).rules.length },
      todos: stepsOf(LIBRARY).rules.map(({ label }) => under(`${label}: no function is given for this rule`)),
    });
  });
});

describe("testModel with two starts that hold different facts", () => {
  it('passes both member-leaves(anna) steps, giving start an empty reserved list for the start "unreserved"', () => {
    expect({ counts: countsOf(testsOf("two-starts")), failures: failuresOf("two-starts") }).toEqual({
      counts: { passed: 3, failed: 0, skipped: 0, todo: 0 },
      failures: [],
    });
  });
});

describe("testModel with a rule of the variables MEMBER and MEMBER'", () => {
  it("passes the facts test and the member-passes step with the parameters member and memberPrime", () => {
    expect({ counts: countsOf(testsOf("primed")), failures: failuresOf("primed") }).toEqual({
      counts: { passed: 2, failed: 0, skipped: 0, todo: 0 },
      failures: [],
    });
  });
});

describe("testModel with calls the model forbids", () => {
  it("passes the 276 forbidden calls of the library, which its functions refuse by leaving the state as it was", () => {
    expect(countsOf(refusalsOf("correct"))).toEqual({ passed: 276, failed: 0, skipped: 0, todo: 0 });
  });

  it("refuses only member-reserves(anna) after member-borrows(anna), since reserveBook takes the member alone and ben may reserve there", () => {
    const reserves = refusalsOf("correct").map(({ name }) => name).filter((name) => name.includes(" > member-reserves > ") && name.endsWith(" after member-borrows(anna)"));

    expect(reserves).toEqual(["LIBRARY-SETTLED-CHECK > member-reserves > refuses member-reserves(anna) after member-borrows(anna)"]);
  });

  it("fails 164 of the forbidden calls and no step for a library whose functions trust their caller", () => {
    expect({ steps: countsOf(testsOf("trusting")), refusals: countsOf(refusalsOf("trusting")) }).toEqual({
      steps: { passed: 61, failed: 0, skipped: 0, todo: 0 },
      refusals: { passed: 112, failed: 164, skipped: 0, todo: 0 },
    });
  });

  it("fails door-opens() after door-opens() with forbiddenStepChanged when the open button shuts an open door", () => {
    expect({ steps: countsOf(testsOf("two-buttons")), refusals: refusalsOf("two-buttons").map(({ name, status, errors }) => ({ name, status, message: errors[0]?.message })) }).toEqual({
      steps: { passed: 3, failed: 0, skipped: 0, todo: 0 },
      refusals: [
        {
          name: "DOOR-CHECK > door-opens > refuses door-opens() after door-opens()",
          status: "failed",
          message: forbiddenStepChanged({ call: "pressOpen()", step: "door-opens()", after: "door-opens()" }, { door: ["open"] }, { door: ["closed"] }),
        },
        { name: "DOOR-CHECK > door-closes > refuses door-closes() in the start state", status: "passed", message: undefined },
      ],
    });
  });

  it("fails note-written(current), a value no step gives the rule but the model declares, when the code notes the current week", () => {
    expect(refusalsOf("notes-current-week").map(({ name, status, errors }) => ({ name, status, message: errors[0]?.message }))).toEqual([
      {
        name: "WEEKS-CHECK > note-written > refuses note-written(current) in the start state",
        status: "failed",
        message: forbiddenStepChanged({ call: 'writeNote("current")', step: "note-written(current)", after: "" }, { week: ["current", "finished"], noted: [] }, { week: ["current", "finished"], noted: ["current"] }),
      },
      { name: "WEEKS-CHECK > note-written > refuses note-written(finished) after note-written(finished)", status: "passed", message: undefined },
      {
        name: "WEEKS-CHECK > note-written > refuses note-written(current) after note-written(finished)",
        status: "failed",
        message: forbiddenStepChanged(
          { call: 'writeNote("current")', step: "note-written(current)", after: "note-written(finished)" },
          { week: ["current", "finished"], noted: ["finished"] },
          { week: ["current", "finished"], noted: ["finished", "current"] },
        ),
      },
    ]);
  });

  it("fails dish-served(b) and the second dish-served(a) for a kitchen that serves what it is handed, when no fact is a request", () => {
    expect(statusesOf(refusalsOf("serves-unasked"))).toEqual([
      { name: "ORDERS-CHECK > dish-served > refuses dish-served(b) in the start state", status: "failed" },
      { name: "ORDERS-CHECK > dish-served > refuses dish-served(a) after dish-served(a)", status: "failed" },
      { name: "ORDERS-CHECK > dish-served > refuses dish-served(b) after dish-served(a)", status: "failed" },
    ]);
  });

  it("tries none of those 3 calls and names them in one skipped test when ordered is a request", () => {
    expect({ refusals: refusalsOf("orders-are-requests"), tests: statusesOf(testsOf("orders-are-requests")) }).toEqual({
      refusals: [],
      tests: [
        { name: "ORDERS-CHECK > facts the code does not read", status: "passed" },
        { name: "ORDERS-CHECK > dish-served > dish-served(a)", status: "passed" },
        { name: `ORDERS-CHECK > dish-served > ${notAsked("dish-served", 3, ["ordered"])}`, status: "skipped" },
      ],
    });
  });

  it('fails one test "request orderd" for a request that is no fact of the model', () => {
    expect(failuresOf("request-misspelt").filter(({ name }) => name === "ORDERS-CHECK > request orderd")).toEqual([
      { name: "ORDERS-CHECK > request orderd", message: requestUnknown("orderd", ["ordered", "served"]) },
    ]);
  });

  it("runs no forbidden call for the same buttons with forbiddenSteps: false", () => {
    expect({ steps: countsOf(testsOf("two-buttons-unchecked")), refusals: refusalsOf("two-buttons-unchecked") }).toEqual({
      steps: { passed: 3, failed: 0, skipped: 0, todo: 0 },
      refusals: [],
    });
  });

  it("passes both forbidden calls when the buttons refuse by throwing", () => {
    expect(statusesOf(refusalsOf("refusal-throws"))).toEqual([
      { name: "DOOR-CHECK > door-opens > refuses door-opens() after door-opens()", status: "passed" },
      { name: "DOOR-CHECK > door-closes > refuses door-closes() in the start state", status: "passed" },
    ]);
  });

  it("runs no forbidden call when one button stands for door-opens and door-closes, since every press is a step of the model", () => {
    expect({ steps: countsOf(testsOf("one-function")), refusals: refusalsOf("one-function") }).toEqual({
      steps: { passed: 3, failed: 0, skipped: 0, todo: 0 },
      refusals: [],
    });
  });

  it("skips the forbidden calls of member-reserves with the placeholder note while its function is notWrittenYet()", () => {
    const reserves = refusalsOf("not-written").filter(({ name }) => name.includes(" > member-reserves > "));

    expect([...new Set(reserves.map(({ status, note }) => ({ status, note })).map((one) => JSON.stringify(one)))]).toEqual([
      JSON.stringify({ status: "skipped", note: placeholder("member-reserves") }),
    ]);
  });

  it("lists no forbidden call in a state whose way there needs a rule the table leaves out", () => {
    expect(refusalsOf("rule-left-out").filter(({ name }) => name.includes("member-reserves("))).toEqual([]);
  });

  it("fails door-opens() after door-opens() when the reader hands back one live list that the open button changes in place", () => {
    expect(statusesOf(refusalsOf("live-reader"))).toEqual([
      { name: "DOOR-CHECK > door-opens > refuses door-opens() after door-opens()", status: "failed" },
      { name: "DOOR-CHECK > door-closes > refuses door-closes() in the start state", status: "passed" },
    ]);
  });

  it("fails switch-on() after switch-on() with glow before the call [\"warm\"] against [] when the call makes the reader drop glow", () => {
    expect(refusalsOf("drops-glow").map(({ name, errors }) => ({ name, message: errors[0]?.message }))).toEqual([
      {
        name: "LAMP-CHECK > switch-on > refuses switch-on() after switch-on()",
        message: forbiddenStepChanged({ call: "switchOn()", step: "switch-on()", after: "switch-on()" }, { lamp: ["on"], glow: ["warm"] }, { lamp: ["on"], glow: [] }),
      },
      { name: "LAMP-CHECK > switch-off > refuses switch-off() in the start state", message: undefined },
    ]);
  });

  it("passes both forbidden calls when the reader hands back a list behind a proxy and the buttons refuse", () => {
    expect(statusesOf(refusalsOf("proxy-reader"))).toEqual([
      { name: "DOOR-CHECK > door-opens > refuses door-opens() after door-opens()", status: "passed" },
      { name: "DOOR-CHECK > door-closes > refuses door-closes() in the start state", status: "passed" },
    ]);
  });

  it("passes the 276 forbidden calls when the reader returns the book as an object with its own toJSON", () => {
    expect(countsOf(refusalsOf("to-json-reader"))).toEqual({ passed: 276, failed: 0, skipped: 0, todo: 0 });
  });

  it("fails door-opens() after door-opens() when the reader returns a door whose own toJSON reads its position", () => {
    expect(statusesOf(refusalsOf("own-to-json")).slice(0, 1)).toEqual([{ name: "DOOR-CHECK > door-opens > refuses door-opens() after door-opens()", status: "failed" }]);
  });
});
