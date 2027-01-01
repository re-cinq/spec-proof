import { beforeAll, describe, expect, it } from "vitest";
import {
  factNotLeftOut,
  factsNotRead,
  everyCallRefused,
  factSometimesRead,
  forbiddenStepChanged,
  forbiddenStepsGone,
  leftOutUnknown,
  leftOutUnused,
  leftOutWithoutReason,
  noCallsLeftOut,
  maudeRequired,
  noReader,
  noStart,
  notAsked,
  nothingRead,
  placeholder,
  requestUnknown,
  ruleNotLeftOut,
  ruleWithoutFunction,
  startMismatch,
  stepNotCompared,
} from "../behavior/messages.js";
import { stepsOf } from "../behavior/steps-of.js";
import { countsOf, LIBRARY, runCases, type CaseReport } from "./fixtures/run-cases.js";
import { SHELVES } from "./fixtures/shelves-model.js";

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

const byName = <Named extends { name: string }>(tests: Named[]): Named[] => [...tests].sort((left, right) => left.name.localeCompare(right.name));

const leftOutFailuresOf = (caseName: string): Array<{ name: string; message: string | undefined }> =>
  byName(failuresOf(caseName).filter(({ name }) => name.includes(" > leftOut.")));

const LIBRARY_FACTS = ["member", "book", "reserved", "refused"];

const FACTS_TEST = "facts the code does not read";

const factsFailuresOf = (caseName: string, module = LIBRARY.module): Array<{ name: string; message: string | undefined }> =>
  failuresOf(caseName).filter(({ name }) => name === `${module} > ${FACTS_TEST}`);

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
  it("fails one test named member-reserves with ruleWithoutFunction when the table leaves the rule out without a reason", () => {
    expect(failuresOf("rule-left-out")).toEqual([{ name: under("member-reserves"), message: ruleWithoutFunction("member-reserves", LIBRARY.module) }]);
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

  it('fails member-borrows under its own name beside the unrelated key "helper"', () => {
    expect(failuresOf("unrelated-key").map(({ name }) => name)).toEqual([under("helper"), under("member-borrows")]);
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

  it('fails "facts the code does not read" naming refused when the reader leaves it out without a reason', () => {
    expect(failuresOf("reader-without-refused")).toEqual([
      { name: under("facts the code does not read"), message: factsNotRead("readWithoutRefused", LIBRARY_FACTS, ["refused"]) },
    ]);
  });

  it("skips the 4 steps that change only refused, and passes the other 56, when the reader leaves refused out", () => {
    const uncompared = withStatus("reader-without-refused", "skipped");

    expect({
      counts: countsOf(testsOf("reader-without-refused")),
      rules: [...new Set(uncompared.map(({ name }) => name.split(" > ")[1]))],
      notes: [...new Set(uncompared.map(({ note }) => note))],
    }).toEqual({
      counts: { passed: 56, failed: 1, skipped: 4, todo: 0 },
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
  it("fails one test for each rule of the library with ruleWithoutFunction, and passes the facts test", () => {
    expect({ counts: countsOf(testsOf("start-only")), failures: byName(failuresOf("start-only")) }).toEqual({
      counts: { passed: 1, failed: stepsOf(LIBRARY).rules.length, skipped: 0, todo: 0 },
      failures: byName(stepsOf(LIBRARY).rules.map(({ label }) => ({ name: under(label), message: ruleWithoutFunction(label, LIBRARY.module) }))),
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

  it('fails one test "forbiddenSteps" with forbiddenStepsGone for a model with forbiddenSteps: false', () => {
    expect(failuresOf("two-buttons-unchecked").filter(({ name }) => name === "DOOR-CHECK > forbiddenSteps")).toEqual([
      { name: "DOOR-CHECK > forbiddenSteps", message: forbiddenStepsGone },
    ]);
  });

  it("tries both forbidden calls of the buttons for a model with forbiddenSteps: false", () => {
    expect(statusesOf(refusalsOf("two-buttons-unchecked"))).toEqual([
      { name: "DOOR-CHECK > door-opens > refuses door-opens() after door-opens()", status: "failed" },
      { name: "DOOR-CHECK > door-closes > refuses door-closes() in the start state", status: "passed" },
    ]);
  });

  it("replays parcel-is-sent by the two steps of a person when the rule carrier-readies on the shorter way is left out, and fails the send that does nothing", () => {
    expect({ failed: failuresOf("person-way").map(({ name }) => name), skipped: withStatus("person-way", "skipped").map(({ name }) => name) }).toEqual({
      failed: ["TWO-WAYS-CHECK > parcel-is-sent > person-packs(), person-readies(), parcel-is-sent()"],
      skipped: ["TWO-WAYS-CHECK > the rule carrier-readies is left out: the carrier is another program"],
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

describe("testModel with a rule left out with a reason", () => {
  const REASON = "the front desk takes reservations on paper";

  it("skips one test naming member-reserves and its reason", () => {
    expect(testsOf("rule-left-out-declared").filter(({ name }) => name.includes("the rule member-reserves is left out")).map(({ name, status }) => ({ name, status }))).toEqual([
      { name: under(`the rule member-reserves is left out: ${REASON}`), status: "skipped" },
    ]);
  });

  it("skips one test for each rule whose ways need member-reserves, counting its steps", () => {
    const { rules, steps } = stepsOf(LIBRARY);
    const pairs = rules
      .filter(({ label }) => label !== "member-reserves")
      .map(({ label }) => ({ label, count: steps.filter(({ path }) => path.at(-1)?.rule === label && path.some(({ rule }) => rule === "member-reserves")).length }))
      .filter(({ count }) => count > 0)
      .map(({ label, count }) => ({
        name: under(`${label} > ${count} ${count === 1 ? "step is" : "steps are"} not replayed: the way there needs the rule member-reserves`),
        status: "skipped",
      }));

    expect(byName(statusesOf(testsOf("rule-left-out-declared").filter(({ name }) => name.includes("not replayed"))))).toEqual(byName(pairs));
  });

  it("passes 5 tests with 0 failed and 0 todo when member-reserves is left out with a reason", () => {
    expect(countsOf(testsOf("rule-left-out-declared"))).toMatchObject({ passed: 5, failed: 0, todo: 0 });
  });

  it('skips "1 step is not replayed" for door-closes when door-opens is left out', () => {
    expect(statusesOf(testsOf("door-without-opens").filter(({ name }) => name.includes("not replayed")))).toEqual([
      { name: "DOOR-CHECK > door-closes > 1 step is not replayed: the way there needs the rule door-opens", status: "skipped" },
    ]);
  });

  it("counts the steps behind member-reserves, which has no function and no reason, in one skipped test per rule and 0 todo", () => {
    const { rules, steps } = stepsOf(LIBRARY);
    const pairs = rules
      .filter(({ label }) => label !== "member-reserves")
      .map(({ label }) => ({ label, count: steps.filter(({ path }) => path.at(-1)?.rule === label && path.some(({ rule }) => rule === "member-reserves")).length }))
      .filter(({ count }) => count > 0)
      .map(({ label, count }) => ({
        name: under(`${label} > ${count} ${count === 1 ? "step is" : "steps are"} not replayed: the way there needs the rule member-reserves`),
        status: "skipped",
      }));

    expect({
      todo: countsOf(testsOf("rule-left-out")).todo,
      skipped: byName(statusesOf(testsOf("rule-left-out").filter(({ name }) => name.includes("not replayed")))),
    }).toEqual({ todo: 0, skipped: byName(pairs) });
  });

  it("skips one test naming lamp-is-mended, a rule that never fires", () => {
    expect(statusesOf(testsOf("dormant-left-out").filter(({ name }) => name.includes("lamp-is-mended")))).toEqual([
      { name: "DORMANT-CHECK > the rule lamp-is-mended is left out: a broken lamp is replaced", status: "skipped" },
    ]);
  });
});

describe("testModel with a fact left out with a reason", () => {
  it("skips one test naming refused and its reason", () => {
    expect(statusesOf(testsOf("reader-without-refused-declared").filter(({ name }) => name.includes("the fact refused")))).toEqual([
      { name: under("the fact refused is left out: nobody records who was turned away"), status: "skipped" },
    ]);
  });

  it("passes the facts test and 56 steps with 0 failed", () => {
    expect(countsOf(testsOf("reader-without-refused-declared"))).toEqual({ passed: 57, failed: 0, skipped: 5, todo: 0 });
  });

  it("fails the facts test naming only reserved when the reader leaves reserved and refused out and only refused has a reason", () => {
    expect(factsFailuresOf("reader-without-reserved-and-refused")).toEqual([
      { name: under(FACTS_TEST), message: factsNotRead("readWithoutBoth", LIBRARY_FACTS, ["reserved"]) },
    ]);
  });

  it("fails the facts test with factNotLeftOut when readLibrary returns refused", () => {
    expect(failuresOf("left-out-read-fact")).toEqual([{ name: under("facts the code does not read"), message: factNotLeftOut("readLibrary", "refused") }]);
  });
});

describe("testModel with a reader that returns reserved after only one of two starts", () => {
  const sometimesReserved = (): Array<{ name: string; message: string }> => [
    { name: "SHELVES-CHECK > facts the code does not read", message: factSometimesRead("read", "reserved") },
  ];

  it('fails the facts test with factSometimesRead when reserved is missing after the start "unreserved"', () => {
    expect(factsFailuresOf("reader-drops-empty-reserved", SHELVES.module)).toEqual(sometimesReserved());
  });

  it('fails the facts test with factSometimesRead when reserved is missing after the start "reserved"', () => {
    expect(factsFailuresOf("reader-drops-held-reserved", SHELVES.module)).toEqual(sometimesReserved());
  });

  it("fails the facts test with factSometimesRead when reserved has a reason", () => {
    expect(factsFailuresOf("reader-drops-empty-reserved-declared", SHELVES.module)).toEqual(sometimesReserved());
  });
});

describe("testModel with forbidden calls left out with a reason", () => {
  it('skips "1 forbidden call of door-opens is left out" and tries only door-closes', () => {
    const leftOut = testsOf("two-buttons-calls-left-out").filter(({ name }) => name.includes("left out"));

    expect(byName(statusesOf([...refusalsOf("two-buttons-calls-left-out"), ...leftOut]))).toEqual(
      byName([
        { name: "DOOR-CHECK > door-closes > refuses door-closes() in the start state", status: "passed" },
        { name: "DOOR-CHECK > door-opens > 1 forbidden call of door-opens is left out: the panel disables the open button", status: "skipped" },
      ]),
    );
  });

  it("fails the left-out forbidden call of door-opens when the button refuses it", () => {
    expect(failuresOf("calls-left-out-refused")).toEqual([
      { name: "DOOR-CHECK > door-opens > 1 forbidden call of door-opens is left out: the button once toggled", message: everyCallRefused("door-opens") },
    ]);
  });

  it('skips "3 forbidden calls of dish-served are left out" when the kitchen serves a table that never ordered', () => {
    expect({
      refusals: refusalsOf("serves-unasked-left-out"),
      leftOut: statusesOf(testsOf("serves-unasked-left-out").filter(({ name }) => name.includes("left out"))),
    }).toEqual({
      refusals: [],
      leftOut: [{ name: "ORDERS-CHECK > dish-served > 3 forbidden calls of dish-served are left out: the waiter checks the order", status: "skipped" }],
    });
  });

  it("keeps the 3 unasked calls in the notAsked test and fails leftOut.forbiddenCalls.dish-served, which has none left", () => {
    expect(byName(statusesOf(testsOf("orders-are-requests-left-out")))).toEqual(
      byName([
        { name: "ORDERS-CHECK > facts the code does not read", status: "passed" },
        { name: "ORDERS-CHECK > dish-served > dish-served(a)", status: "passed" },
        { name: `ORDERS-CHECK > dish-served > ${notAsked("dish-served", 3, ["ordered"])}`, status: "skipped" },
        { name: "ORDERS-CHECK > leftOut.forbiddenCalls.dish-served", status: "failed" },
      ]),
    );
  });
});

describe("testModel with a mistake in leftOut", () => {
  it("fails one test for the fact refusd and one for the rule member-borows in rules and in forbiddenCalls", () => {
    const rules = stepsOf(LIBRARY).rules.map(({ label }) => label);

    expect(leftOutFailuresOf("left-out-unknown")).toEqual(
      byName([
        { name: under("leftOut.facts.refusd"), message: leftOutUnknown("facts", "refusd", LIBRARY_FACTS) },
        { name: under("leftOut.rules.member-borows"), message: leftOutUnknown("rules", "member-borows", rules) },
        { name: under("leftOut.forbiddenCalls.member-borows"), message: leftOutUnknown("forbiddenCalls", "member-borows", rules) },
      ]),
    );
  });

  it("fails one test for each empty or blank reason", () => {
    expect(leftOutFailuresOf("left-out-without-reason")).toEqual(
      byName([
        { name: under("leftOut.facts.refused"), message: leftOutWithoutReason("facts", "refused") },
        { name: under("leftOut.rules.member-reserves"), message: leftOutWithoutReason("rules", "member-reserves") },
        { name: under("leftOut.forbiddenCalls.member-borrows"), message: leftOutWithoutReason("forbiddenCalls", "member-borrows") },
      ]),
    );
  });

  it("fails leftOut.rules.member-reserves with ruleNotLeftOut when the table has its function", () => {
    expect(failuresOf("left-out-function")).toEqual([{ name: under("leftOut.rules.member-reserves"), message: ruleNotLeftOut("member-reserves") }]);
  });

  it("fails leftOut.forbiddenCalls.door-opens with noCallsLeftOut when one button allows every press", () => {
    expect(failuresOf("one-function-calls-left-out")).toEqual([{ name: "DOOR-CHECK > leftOut.forbiddenCalls.door-opens", message: noCallsLeftOut("door-opens") }]);
  });

  it("passes the 8 lend tests and fails leftOut.facts.refusd and leftOut.rules.member-borows for a table of operators only", () => {
    expect({ counts: countsOf(testsOf("operators-only-left-out")), failed: leftOutFailuresOf("operators-only-left-out").map(({ name }) => name) }).toEqual({
      counts: { passed: 8, failed: 2, skipped: 0, todo: 0 },
      failed: [under("leftOut.facts.refusd"), under("leftOut.rules.member-borows")],
    });
  });
});

describe("testModel with a fact left out that the reader returns only after some step", () => {
  it("fails the steps that expect refused entries with factNotLeftOut", () => {
    const refusing = stepsOf(LIBRARY)
      .steps.filter(({ expected }) => expected.refused !== undefined)
      .map(({ path, told }) => ({ name: oneStepAfter(path.at(-1)?.rule ?? "", told), message: factNotLeftOut("readRefusedOnceAsked", "refused") }));

    expect(byName(failuresOf("left-out-read-after-step"))).toEqual(byName(refusing));
  });
});

describe("testModel with a valid leftOut entry for a table of operators only", () => {
  it("fails one test with leftOutUnused for the fact refused, the rule member-borrows and the calls of member-returns", () => {
    expect(leftOutFailuresOf("operators-only-unused-left-out")).toEqual(
      byName([
        { name: under("leftOut.facts.refused"), message: leftOutUnused("facts", "refused") },
        { name: under("leftOut.rules.member-borrows"), message: leftOutUnused("rules", "member-borrows") },
        { name: under("leftOut.forbiddenCalls.member-returns"), message: leftOutUnused("forbiddenCalls", "member-returns") },
      ]),
    );
  });
});

describe("testModel with a refused function whose rule is in leftOut.forbiddenCalls", () => {
  it('fails only the test member-reserves for the parameter "who"', () => {
    expect(failuresOf("parameter-who-calls-left-out").map(({ name }) => name)).toEqual([under("member-reserves")]);
  });
});

describe("testModel with SPEC_PROOF_REQUIRED=1", () => {
  let required: Map<string, CaseReport>;

  const testsWith = (caseName: string, refusal: boolean): CaseReport["tests"] => (required.get(caseName)?.tests ?? []).filter((test) => isRefusal(test) === refusal);

  beforeAll(() => {
    required = runCases({ SPEC_PROOF_REQUIRED: "1" }, ["not-written.case", "operator-not-written.case", "reader-without-refused-declared.case"]);
  }, 60_000);

  it("fails the 56 steps that reach notWrittenYet() with the placeholder message", () => {
    const tests = testsWith("not-written", false);

    expect({
      counts: countsOf(tests),
      messages: [...new Set(tests.filter(({ status }) => status === "failed").map(({ errors }) => errors[0]?.message))],
    }).toEqual({ counts: { passed: 5, failed: 56, skipped: 0, todo: 0 }, messages: [placeholder("member-reserves")] });
  });

  it("fails the 8 lend tests with the placeholder message of lend while lend is notWrittenYet()", () => {
    expect(testsWith("operator-not-written", false).map(({ status, errors }) => ({ status, message: errors[0]?.message }))).toEqual(
      Array.from({ length: 8 }, () => ({ status: "failed", message: placeholder("lend") })),
    );
  });

  it("fails the forbidden calls of member-reserves while its function is notWrittenYet()", () => {
    const reserves = testsWith("not-written", true).filter(({ name }) => name.includes(" > member-reserves > "));

    expect([...new Set(reserves.map(({ status }) => status))]).toEqual(["failed"]);
  });

  it("passes 57 and skips 5 when refused is left out with a reason, as without SPEC_PROOF_REQUIRED", () => {
    expect(countsOf(testsWith("reader-without-refused-declared", false))).toEqual({ passed: 57, failed: 0, skipped: 5, todo: 0 });
  });
});

describe("testModel under spec-proof mutants", () => {
  let mutated: Map<string, CaseReport>;

  const testsIn = (caseName: string): CaseReport["tests"] => mutated.get(caseName)?.tests ?? [];

  beforeAll(() => {
    const here = process.cwd();
    const cases = ["start-only.case", "reader-without-refused.case", "left-out-unknown.case", "left-out-function.case", "left-out-read-fact.case", "left-out-read-after-step.case", "operators-only-unused-left-out.case", "reader-drops-empty-reserved.case"];

    mutated = runCases({ SPEC_PROOF_MODEL_FROM: here, SPEC_PROOF_MODEL_TO: here }, cases);
  }, 60_000);

  it("lists one todo for each rule of the library for a table of start and a reader only", () => {
    expect(statusesOf(testsIn("start-only").filter(({ status }) => status !== "passed"))).toEqual(
      stepsOf(LIBRARY).rules.map(({ label }) => ({ name: under(`${label}: no function is given for this rule`), status: "todo" })),
    );
  });

  it('skips "facts the code does not read" when the reader leaves refused out', () => {
    expect(statusesOf(testsIn("reader-without-refused").filter(({ name }) => name === under("facts the code does not read")))).toEqual([
      { name: under("facts the code does not read"), status: "skipped" },
    ]);
  });

  it("counts 0 failed for left-out-unknown, left-out-function and left-out-read-fact", () => {
    const failed = ["left-out-unknown", "left-out-function", "left-out-read-fact"].map((caseName) => countsOf(testsIn(caseName)).failed);

    expect(failed).toEqual([0, 0, 0]);
  });

  it("counts 0 failed when refused is left out and returned only after some step", () => {
    expect(countsOf(testsIn("left-out-read-after-step")).failed).toEqual(0);
  });

  it('skips "facts the code does not read" when reserved is returned after one of two starts only', () => {
    const factsTest = testsIn("reader-drops-empty-reserved").filter(({ name }) => name.endsWith("facts the code does not read"));

    expect(factsTest.map(({ status }) => status)).toEqual(["skipped"]);
  });

  it("counts 0 failed for a valid leftOut entry of a table of operators only", () => {
    expect(countsOf(testsIn("operators-only-unused-left-out")).failed).toEqual(0);
  });
});

describe("testModel with passedOver, a fact a file declares and no state of the model holds", () => {
  it("passes the 60 steps and the facts test when the reader returns passedOver: []", () => {
    expect(countsOf(testsOf("reader-passed-over-empty"))).toEqual({ passed: 61, failed: 0, skipped: 0, todo: 0 });
  });

  it("fails the steps that expect refused entries with passedOver expected [] when the reader returns them as passedOver too", () => {
    const refusing = stepsOf(LIBRARY)
      .steps.filter(({ expected }) => expected.refused !== undefined)
      .map(({ path, told }) => oneStepAfter(path.at(-1)?.rule ?? "", told));

    expect({
      failed: failuresOf("reader-passes-over").map(({ name }) => name).sort(),
      expectsNone: failuresOf("reader-passes-over").every(({ message }) => /\n {2}passedOver\n {4}the model expects {3}\[\]\n {4}the code has {8}\["/.test(message ?? "")),
    }).toEqual({ failed: refusing.sort(), expectsNone: true });
  });

  it("skips one test naming passedOver and its reason, with 0 failed, when leftOut.facts names it", () => {
    expect({
      failures: failuresOf("passed-over-left-out"),
      leftOut: statusesOf(testsOf("passed-over-left-out").filter(({ name }) => name.includes("passedOver"))),
    }).toEqual({
      failures: [],
      leftOut: [{ name: under("the fact passedOver is left out: the desk never passes a member over"), status: "skipped" }],
    });
  });

  it("fails only the facts test with factNotLeftOut when passedOver is left out and the reader returns it", () => {
    expect(failuresOf("passed-over-left-out-read")).toEqual([{ name: under(FACTS_TEST), message: factNotLeftOut("readWithPassedOver", "passedOver") }]);
  });
});
