import { describe, expect, it } from "vitest";
import { lintSources } from "./lint.js";
import { parseMaude } from "./parse-maude.js";

const inModule = (...body: string[]): string =>
  ["*** A model.", "fmod WORDS is", ...body.map((line) => `  ${line}`), "endfm", ""].join("\n");

const findingsIn = (rule: string, files: Record<string, string>) =>
  lintSources(Object.entries(files).map(([file, text]) => parseMaude(file, text))).filter((found) => found.rule === rule);

const VOCABULARY = "specs/vocabulary/repos.maude";

describe("vocabulary-states", () => {
  it.each([
    {
      name: "an equation for holds",
      line: 'eq holds("repos:R1", REST) = true .',
    },
    {
      name: "an equation for scenario",
      line: 'eq scenario("repos:R1") = none .',
    },
    {
      name: "a conditional equation for promise",
      line: 'ceq promise("repos:R1", REST) = true if REST == REST .',
    },
    { name: "an equation for claim", line: 'eq claim("repos:R1") = "x" .' },
    {
      name: "an equation for amendedBy",
      line: 'eq amendedBy("repos:R2") = "repos:R1" .',
    },
    {
      name: "a saying through says",
      line: 'eq repoSaid = says("repos:R1", "request GET /repos", "status", "200") .',
    },
    {
      name: "a saying through answers",
      line: 'eq repoSaid = answers("repos:R1", "GET /repos", "status", "200") .',
    },
    {
      name: "a saying through answersTo",
      line: 'eq repoSaid = answersTo("repos:R1", "guest", "GET /repos", "status", "403") .',
    },
    {
      name: "a saying through shows",
      line: 'eq repoSaid = shows("repos:R1", "list", "label", "Repos") .',
    },
    {
      name: "a saying through hides",
      line: 'eq repoSaid = hides("repos:R1", "list") .',
    },
    { name: "a rule", line: "rl [repo-opens] : { REST } => { REST } ." },
    {
      name: "a conditional rule",
      line: "crl [repo-opens] : { REST } => { REST } if REST == REST .",
    },
  ])("reports $name in a file of a vocabulary folder", ({ line }) => {
    const found = findingsIn("vocabulary-states", {
      [VOCABULARY]: inModule("vars REST : Soup .", line),
    });

    expect(found).toMatchObject([{ file: VOCABULARY, line: 4, rule: "vocabulary-states" }]);
  });

  it("names what was found and says the vocabulary only names things", () => {
    const [found] = findingsIn("vocabulary-states", {
      [VOCABULARY]: inModule('eq holds("repos:R1", REST) = true .'),
    });

    expect(found?.message).toEqual(
      "the vocabulary states holds(...), and it only names things: declare the sort, fact or helper here, and let a spec state it",
    );
  });

  it.each(["*** @spec repos Repository access", "*** @stmt FR1 a repo is there", "*** @skip FR2 not modelled"])(
    "reports the tag %s in a vocabulary file",
    (tag) => {
      const found = findingsIn("vocabulary-states", {
        [VOCABULARY]: inModule(tag),
      });

      expect(found).toMatchObject([{ line: 3, rule: "vocabulary-states" }]);
    },
  );

  it("finds nothing to fix in operators, sorts, subsorts, variables and a helper equation", () => {
    const text = inModule(
      "sort Repo .",
      "subsort Repo < Fact .",
      "vars REPO OWNER : String .",
      "op repoOf : String String -> Fact [ctor] .",
      "op slug : String String -> String .",
      'eq slug(OWNER, REPO) = OWNER + "/" + REPO .',
    );

    expect(findingsIn("vocabulary-states", { [VOCABULARY]: text })).toEqual([]);
  });

  it("finds nothing in a holds equation of a file outside a vocabulary folder", () => {
    const text = inModule("vars REST : Soup .", 'eq holds("repos:R1", REST) = true .');

    expect(findingsIn("vocabulary-states", { "specs/repos/spec.maude": text })).toEqual([]);
  });

  it("does not take the word holds inside a string for a statement", () => {
    const text = inModule('eq phrase = "the team holds(this)" .');

    expect(findingsIn("vocabulary-states", { [VOCABULARY]: text })).toEqual([]);
  });
});

describe("private-word", () => {
  const vocabulary = inModule("sort Repo .", "op repoOf : String -> Fact [ctor] .");

  it("reports the sort Repo declared in a spec when the vocabulary declares it, because sort names are shared by every loaded module", () => {
    expect(
      findingsIn("private-word", {
        [VOCABULARY]: vocabulary,
        "specs/repos/spec.maude": inModule("sorts Phase Repo ."),
      }),
    ).toEqual([
      {
        file: "specs/repos/spec.maude",
        line: 3,
        rule: "private-word",
        message: `the sort Repo is a word of the shared vocabulary (${VOCABULARY}:3): use that one, or name a different thing differently`,
      },
    ]);
  });

  it("reports repoOf declared in a spec when the vocabulary declares it, whatever the arguments", () => {
    const spec = inModule("op repoOf : String String Nat -> Soup .");

    expect(
      findingsIn("private-word", {
        [VOCABULARY]: vocabulary,
        "specs/repos/spec.maude": spec,
      }),
    ).toEqual([
      {
        file: "specs/repos/spec.maude",
        line: 3,
        rule: "private-word",
        message: `repoOf is a word of the shared vocabulary (${VOCABULARY}:4): use that one, or name a different thing differently`,
      },
    ]);
  });

  it("finds nothing when no vocabulary file is among the files", () => {
    expect(
      findingsIn("private-word", {
        "specs/repos/spec.maude": inModule("op repoOf : String -> Fact [ctor] ."),
      }),
    ).toEqual([]);
  });

  it("finds nothing in a spec that declares another word than the vocabulary", () => {
    const spec = inModule("op teamOf : String -> Fact [ctor] .");

    expect(
      findingsIn("private-word", {
        [VOCABULARY]: vocabulary,
        "specs/repos/spec.maude": spec,
      }),
    ).toEqual([]);
  });

  it("reports the same word as private-word alone when shared-operator-name would fire on the same line", () => {
    const sources = [
      parseMaude(VOCABULARY, vocabulary),
      parseMaude("specs/repos/spec.maude", inModule("op repoOf : String -> Fact [ctor] .").replace("WORDS", "SPEC")),
    ];

    expect(
      lintSources(sources)
        .filter(({ rule }) => rule === "private-word" || rule === "shared-operator-name")
        .map(({ rule }) => rule),
    ).toEqual(["private-word"]);
  });
});
