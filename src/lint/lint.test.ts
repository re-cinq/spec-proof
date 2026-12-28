import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { lintFiles, lintSources } from "./lint.js";
import { parseMaude } from "./parse-maude.js";

const rulesIn = (text: string): string[] => [
  ...new Set(lintSources([parseMaude("model.maude", text)]).map(({ rule }) => rule)),
];

const inModule = (...body: string[]): string =>
  ["*** A model.", "mod MODEL is", ...body.map((line) => `  ${line}`), "endm", ""].join("\n");

const KERNEL = readdirSync("kernel").map((file) => `kernel/${file}`);
const LIBRARY = ["check.maude", "vocabulary/library.maude", "lending/spec.maude", "reservations/spec.maude"].map((file) => `examples/library/${file}`);

describe("lint", () => {
  it("finds nothing to fix in the kernel and the library example, Maude's own warnings included", () => {
    expect(lintFiles([...KERNEL, ...LIBRARY], "examples/library/check.maude")).toEqual([]);
  });

  it("finds no duplicate-tag in two tags FR1 and FR2 that both carry a model stamp", () => {
    expect(rulesIn(inModule("*** @stmt FR1 @70eabaa0 =1e7912b3 the door opens", "*** @stmt FR2 @d55f648e =00000000 the door shuts"))).not.toContain("duplicate-tag");
  });

  it("finds nothing to fix in a module with one labelled, phrased rule", () => {
    expect(
      rulesIn(
        inModule(
          "op door : Bool -> Fact [ctor] .",
          "vars REST : Soup .",
          'eq say(door(true)) = "The door is open." .',
          'eq say(door(false)) = "The door is shut." .',
          "eq act('door-opens) = \"Someone opens the door.\" .",
          "rl [door-opens] : { door(false) REST } => { door(true) REST } .",
        ),
      ),
    ).toEqual([]);
  });

  it.each([
    { rule: "no-tab", text: inModule("op door : Bool -> Fact [ctor] .\t*** a tab") },
    { rule: "no-trailing-space", text: "*** A model. \nmod MODEL is\nendm\n" },
    { rule: "line-length", text: `*** ${"long ".repeat(30)}\nmod MODEL is\nendm\n` },
    { rule: "comment-space", text: "***A model.\nmod MODEL is\nendm\n" },
    { rule: "no-block-comment", text: "*** (a note in brackets)\nmod MODEL is\nendm\n" },
    { rule: "comment-marker", text: inModule("op openDoor : -> Soup . --- opens it") },
    { rule: "file-comment", text: "mod MODEL is\nendm\n" },
    { rule: "final-newline", text: "*** A model.\nmod MODEL is\nendm" },
    { rule: "indent", text: "*** A model.\nmod MODEL is\n    op openDoor : -> Soup .\nendm\n" },
    { rule: "module-name", text: "*** A model.\nmod doorModel is\nendm\n" },
    { rule: "rule-label", text: inModule("vars REST : Soup .", "rl { REST } => { REST } .") },
    { rule: "rule-label", text: inModule("vars REST : Soup .", "rl [DoorOpens] : { REST } => { REST } .") },
    { rule: "operator-name", text: inModule("op Open_door : -> Soup .", "op od : -> Soup .") },
    { rule: "operator-arguments", text: inModule("op ticket : Nat Nat Nat Nat Nat Nat -> Soup .") },
    { rule: "variable-name", text: inModule("var S : Soup .", "op keep : Soup -> Soup .", "eq keep(S) = S .") },
    { rule: "unused-variable", text: inModule("vars REST : Soup .") },
    { rule: "duplicate-operator", text: inModule("op keep : Soup -> Soup .", "op keep : Soup -> Soup .") },
    {
      rule: "duplicate-label",
      text: inModule("vars REST : Soup .", "rl [door-opens] : { REST } => { REST } .", "rl [door-opens] : { REST } => { none } ."),
    },
    { rule: "duplicate-statement", text: inModule("vars REST : Soup .", "eq keep(REST) = REST .", "eq keep(REST) = REST .") },
    { rule: "duplicate-left-side", text: inModule("vars REST : Soup .", "eq keep(REST) = REST .", "eq keep(REST) = none .") },
    {
      rule: "duplicate-phrase",
      text: inModule("eq act('door-opens) = \"The door moves.\" .", "eq act('door-shuts) = \"The door moves.\" ."),
    },
    { rule: "duplicate-tag", text: inModule("*** @stmt FR1 the door opens", "*** @stmt FR1 the door shuts") },
    { rule: "duplicate-tag", text: inModule("*** @stmt FR1 @70eabaa0 =1e7912b3 the door opens", "*** @stmt FR1 @d55f648e =00000000 the door shuts") },
    { rule: "fact-phrase", text: inModule("op door : Bool -> Fact [ctor] .") },
    { rule: "rule-phrase", text: inModule("vars REST : Soup .", "rl [door-opens] : { REST } => { REST } .") },
    { rule: "statement-phrase", text: inModule("vars REST : Soup .", 'eq holds("doors:D1", REST) = true .') },
    { rule: "holds-everywhere", text: inModule("vars REST : Soup .", 'eq holds("doors:D1", door(true) REST) = false .') },
    { rule: "route-trailing-slash", text: inModule('eq loansSaid = answers("loans:L1", "POST /loans/", "status", "201") .') },
    {
      rule: "route-trailing-slash",
      text: inModule('eq loansSaid = answersTo("loans:L1", "guest", "POST /loans/", "status", "403") .'),
    },
    {
      rule: "route-spelling",
      text: inModule(
        'eq loansSaid = answers("loans:L1", "GET /loans/{id}", "status", "404") ;;',
        '    answers("loans:L2", "GET /loans/42", "status", "200") .',
      ),
    },
    {
      rule: "route-spelling",
      text: inModule(
        'eq loansSaid = answers("loans:L1", "GET /loans/{id}", "status", "404") ;;',
        '    answers("loans:L2", "GET /loans/{loan}", "status", "200") .',
      ),
    },
  ])("reports $rule", ({ rule, text }) => {
    expect(rulesIn(text)).toContain(rule);
  });

  it("finds nothing to fix in GET /loans/{id} beside GET /loans and POST /loans/{id}/return", () => {
    expect(
      rulesIn(
        inModule(
          'eq loansSaid = answers("loans:L1", "GET /loans/{id}", "status", "200") ;;',
          '    answers("loans:L2", "GET /loans", "status", "200") ;;',
          '    answers("loans:L3", "POST /loans/{id}/return", "status", "204") .',
        ),
      ),
    ).toEqual([]);
  });

  it("names where GET /loans/{id} was written when it reports GET /loans/42", () => {
    const source = parseMaude(
      "model.maude",
      inModule(
        'eq loansSaid = answers("loans:L1", "GET /loans/{id}", "status", "404") ;;',
        '    answers("loans:L2", "GET /loans/42", "status", "200") .',
      ),
    );

    expect(lintSources([source]).filter(({ rule }) => rule === "route-spelling")).toEqual([
      {
        file: "model.maude",
        line: 3,
        rule: "route-spelling",
        message: "GET /loans/42 is also written GET /loans/{id} at model.maude:3; write a request one way, or the check never compares the two",
      },
    ]);
  });

  it("reports the badge put within the toolbar of a job that the refresh button fills as a slot", () => {
    const source = parseMaude(
      "model.maude",
      inModule(
        'eq jobsSaid(JOB) = shows("jobs:J9", "refresh of " + called(JOB), "slot", "toolbar of " + called(JOB)) ;;',
        '    shows("dead:D7", "badge of " + called(JOB), "within", "toolbar of " + called(JOB)) .',
      ),
    );

    expect(lintSources([source]).filter(({ rule }) => rule === "place-slot-and-within")).toEqual([
      {
        file: "model.maude",
        line: 3,
        rule: "place-slot-and-within",
        message:
          '"toolbar of " + called(JOB) is a slot at model.maude:3; say "slot" here as well, or the check never compares the two parts',
      },
    ]);
  });

  it("finds nothing to fix in a badge within the header beside a refresh button in the toolbar slot", () => {
    expect(
      rulesIn(
        inModule(
          'eq jobsSaid = shows("jobs:J9", "refresh", "slot", "toolbar") ;; shows("jobs:J9", "badge", "within", "header") .',
        ),
      ),
    ).not.toContain("place-slot-and-within");
  });

  const linesOfComments = (count: number): string =>
    ["*** A model.", "mod MODEL is", ...Array.from({ length: count - 3 }, () => "  *** a line"), "endm", ""].join("\n");

  it("reports a file of 201 lines at line 201", () => {
    expect(lintSources([parseMaude("model.maude", linesOfComments(201))])).toEqual([
      {
        file: "model.maude",
        line: 201,
        rule: "file-length",
        message: "201 lines; a file holds 200 at most: move a section of the spec into a file of its own and include it",
      },
    ]);
  });

  it("finds nothing to fix in a file of 200 lines", () => {
    expect(lintSources([parseMaude("model.maude", linesOfComments(200))])).toEqual([]);
  });

  it("reports the saying a reservations model files under lending:L5", () => {
    const text = ["*** Reservations.", "*** @spec reservations spec.md", "mod RESERVATIONS is", '  eq reservedSaid = shows("lending:L5", "borrow", "label", "Reserve") .', "endm", ""].join("\n");

    expect(lintSources([parseMaude("spec.maude", text)]).filter(({ rule }) => rule === "foreign-statement")).toEqual([
      {
        file: "spec.maude",
        line: 4,
        rule: "foreign-statement",
        message:
          "lending:L5 belongs to the spec lending, this file states reservations: state it under a statement of reservations, and declare amendedBy if it changes the older one",
      },
    ]);
  });

  it("finds nothing to fix in amendedBy and withdrawn naming lending:L4 from the reservations model", () => {
    const text = [
      "*** Reservations.",
      "*** @spec reservations spec.md",
      "mod RESERVATIONS is",
      '  eq amendedBy("lending:L4") = "reservations:R3" .',
      '  ceq lend(MEMBER, SOUP) = SOUP if not withdrawn("lending:L4", SOUP) .',
      "endm",
      "",
    ].join("\n");

    expect(lintSources([parseMaude("spec.maude", text)]).map(({ rule }) => rule)).not.toContain("foreign-statement");
  });

  it("reports noticeOf declared for a Loop in TAB and again in PAUSE", () => {
    const sources = [
      parseMaude("tab.maude", ["*** A tab.", "mod TAB is", "  op noticeOf : Loop -> String .", "endm", ""].join("\n")),
      parseMaude("pause.maude", ["*** A pause.", "mod PAUSE is", "  op noticeOf : Loop -> String .", "endm", ""].join("\n")),
    ];

    expect(lintSources(sources).filter(({ rule }) => rule === "shared-operator-name")).toEqual([
      {
        file: "pause.maude",
        line: 3,
        rule: "shared-operator-name",
        message:
          "the operator noticeOf : Loop is also declared in TAB at tab.maude:3; loaded together they are one operator: rename this one, or include that module and drop the declaration",
      },
    ]);
  });

  it("reports switch-turned-on, which adds switchOn to any soup with no condition", () => {
    expect(rulesIn(inModule("vars SOUP : Soup .", "rl [switch-turned-on] : { SOUP } => { switchOn SOUP } ."))).toContain("rule-grows");
  });

  it.each([
    { name: "a rule with a condition", rule: "crl [switch-turned-on] : { SOUP } => { switchOn SOUP } if not has(switchOn, SOUP) ." },
    { name: "a rule that hands its soup to an effect", rule: "rl [member-borrows] : { member(M) SOUP } => { lend(M, member(M) SOUP) } ." },
    { name: "a rule that changes a fact", rule: "rl [door-opens] : { door(false) SOUP } => { door(true) SOUP } ." },
  ])("finds no growing rule in $name", ({ rule }) => {
    expect(rulesIn(inModule("vars SOUP : Soup .", rule))).not.toContain("rule-grows");
  });

  it("reports the warning Maude gives for an operator used with a sort it was not declared for", () => {
    expect([...new Set(lintFiles([], "src/lint/fixtures/warned.maude").map(({ rule }) => rule))]).toEqual(["maude"]);
  });
});
