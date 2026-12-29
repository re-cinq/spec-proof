import { describe, expect, it } from "vitest";
import { fileKindFindings } from "./file-kind-rules.js";
import { parseMaude } from "./parse-maude.js";

const PART = "staged-questions";
const never = (): boolean => false;

const moduleOf = (name: string, ...body: string[]): string =>
  ["*** A file.", `mod ${name} is`, ...body.map((line) => `  ${line}`), "endm", ""].join("\n");

const kindFindings = (files: Record<string, string>, existsOnDisk: (file: string) => boolean = never) =>
  fileKindFindings(
    Object.entries(files).map(([file, text]) => parseMaude(file, text)),
    existsOnDisk,
  );

const only = (rule: string, files: Record<string, string>, existsOnDisk?: (file: string) => boolean) =>
  kindFindings(files, existsOnDisk).filter((found) => found.rule === rule);

describe("file-kind", () => {
  it("reports staged-questions.stuff.maude as a second extension that is no kind", () => {
    expect(only("file-kind", { [`${PART}.stuff.maude`]: moduleOf("STAGED") })).toEqual([
      {
        file: `${PART}.stuff.maude`,
        line: 1,
        rule: "file-kind",
        message: `.stuff is not a file kind: the kinds are rules, statements, words and worlds; rename the file ${PART}.<kind>.maude, or keep its content in ${PART}.maude`,
      },
    ]);
  });

  it("reports staged-questions.words.extra.maude, which has three dots", () => {
    expect(only("file-kind", { [`${PART}.words.extra.maude`]: moduleOf("STAGED") }).map(({ message }) => message)).toEqual([
      `${PART}.words.extra.maude has more than one extension: a file is <part>.maude or <part>.<kind>.maude, the kinds are rules, statements, words and worlds`,
    ]);
  });

  it.each(["rules", "statements", "words", "worlds"])("reports nothing for the kind %s", (kind) => {
    expect(only("file-kind", { [`${PART}.${kind}.maude`]: moduleOf("STAGED") })).toEqual([]);
  });

  it("reports nothing for a part with no second extension", () => {
    expect(only("file-kind", { [`${PART}.maude`]: moduleOf("STAGED") })).toEqual([]);
  });

  it("reports the folder name with a dot as nothing, only the file name counts", () => {
    expect(only("file-kind", { [`v1.2/${PART}.maude`]: moduleOf("STAGED") })).toEqual([]);
  });
});

const RULE = "rl [door-opens] : { door(false) } => { door(true) } .";
const PHRASE = 'eq say(door(true)) = "The door is open." .';
const STATEMENT = 'eq holds("door:D2", SOUP) = true .';
const WORLD = 'eq start("closed") = { door(false) } .';
const INCLUDING_PART = `including ${"STAGED-QUESTIONS"} .`;
const kindFile = (kind: string, module: string, ...body: string[]): Record<string, string> => ({
  [`${PART}.${kind}.maude`]: moduleOf(module, INCLUDING_PART, ...body),
  [`${PART}.maude`]: moduleOf("STAGED-QUESTIONS"),
});

describe("kind-content", () => {
  it("reports a rule in staged-questions.words.maude as belonging to staged-questions.rules.maude", () => {
    expect(only("kind-content", kindFile("words", "STAGED-QUESTIONS-WORDS", PHRASE, RULE))).toEqual([
      {
        file: `${PART}.words.maude`,
        line: 5,
        rule: "kind-content",
        message: `a rule in a words file: move it to ${PART}.rules.maude or ${PART}.maude`,
      },
    ]);
  });

  it.each([
    { kind: "rules", foreign: STATEMENT, noun: "a statement", home: "statements" },
    { kind: "rules", foreign: PHRASE, noun: "a phrase", home: "words" },
    { kind: "rules", foreign: WORLD, noun: "a starting world", home: "worlds" },
    { kind: "statements", foreign: RULE, noun: "a rule", home: "rules" },
    { kind: "statements", foreign: PHRASE, noun: "a phrase", home: "words" },
    { kind: "words", foreign: STATEMENT, noun: "a statement", home: "statements" },
    { kind: "words", foreign: WORLD, noun: "a starting world", home: "worlds" },
    { kind: "worlds", foreign: RULE, noun: "a rule", home: "rules" },
    { kind: "worlds", foreign: PHRASE, noun: "a phrase", home: "words" },
  ])("reports $noun in a $kind file as belonging to $home", ({ kind, foreign, noun, home }) => {
    const own = { rules: RULE, statements: STATEMENT, words: PHRASE, worlds: WORLD }[kind] ?? "";

    expect(only("kind-content", kindFile(kind, `STAGED-QUESTIONS-${kind.toUpperCase()}`, own, foreign)).map(({ message }) => message)).toEqual([
      `${noun} in a ${kind} file: move it to ${PART}.${home}.maude or ${PART}.maude`,
    ]);
  });

  it.each([
    { declaration: "sort Door .", noun: "a sort" },
    { declaration: "subsort Door < Fact .", noun: "a subsort" },
    { declaration: "op door : Bool -> Fact [ctor] .", noun: "a constructor" },
  ])("reports $noun in a words file as logic that belongs to staged-questions.maude", ({ declaration, noun }) => {
    expect(only("kind-content", kindFile("words", "STAGED-QUESTIONS-WORDS", PHRASE, declaration)).map(({ message }) => message)).toEqual([
      `${noun} in a words file: it is logic, which lives in ${PART}.maude`,
    ]);
  });

  it("reports nothing for a helper operator with its equation in a words file", () => {
    expect(
      only("kind-content", kindFile("words", "STAGED-QUESTIONS-WORDS", PHRASE, "op shout : String -> String .", 'eq shout("a") = "A" .')),
    ).toEqual([]);
  });

  it("reports a words file with no phrase at line 1", () => {
    expect(only("kind-content", kindFile("words", "STAGED-QUESTIONS-WORDS", "var DOOR : Fact .")).map(({ line, message }) => [line, message])).toEqual([
      [1, `a words file holds phrases, and this one holds none: put phrases here, or delete the file`],
    ]);
  });

  it("reports a rules file with no rule at line 1", () => {
    expect(only("kind-content", kindFile("rules", "STAGED-QUESTIONS-RULES")).map(({ message }) => message)).toEqual([
      "a rules file holds rules, and this one holds none: put rules here, or delete the file",
    ]);
  });

  it("reports nothing for a part that keeps everything in its own file", () => {
    expect(kindFindings({ [`${PART}.maude`]: moduleOf("STAGED-QUESTIONS", "sort Door .", RULE, PHRASE, STATEMENT, WORLD) })).toEqual([]);
  });
});

describe("kind-partner", () => {
  it("reports a words file with no staged-questions.maude beside it on disk or among the files", () => {
    expect(only("kind-partner", { [`${PART}.words.maude`]: moduleOf("STAGED-QUESTIONS-WORDS", PHRASE) })).toEqual([
      {
        file: `${PART}.words.maude`,
        line: 1,
        rule: "kind-partner",
        message: `a words file belongs to a part: ${PART}.maude is neither among the files nor beside this one`,
      },
    ]);
  });

  it("reports nothing for a words file whose part is on disk but not among the files", () => {
    expect(only("kind-partner", { [`${PART}.words.maude`]: moduleOf("STAGED-QUESTIONS-WORDS", PHRASE) }, () => true)).toEqual([]);
  });

  it("reports a words file that includes neither its part nor another kind file", () => {
    expect(
      only("kind-partner", {
        [`${PART}.maude`]: moduleOf("STAGED-QUESTIONS"),
        [`${PART}.words.maude`]: moduleOf("STAGED-QUESTIONS-WORDS", PHRASE),
      }),
    ).toEqual([
      {
        file: `${PART}.words.maude`,
        line: 2,
        rule: "kind-partner",
        message: "STAGED-QUESTIONS-WORDS does not include STAGED-QUESTIONS, the module of its part: add including STAGED-QUESTIONS .",
      },
    ]);
  });

  it("reports nothing for a words file that includes the module of the rules file of its part", () => {
    expect(
      only("kind-partner", {
        [`${PART}.maude`]: moduleOf("STAGED-QUESTIONS"),
        [`${PART}.rules.maude`]: moduleOf("STAGED-QUESTIONS-RULES", INCLUDING_PART, RULE),
        [`${PART}.words.maude`]: moduleOf("STAGED-QUESTIONS-WORDS", "protecting STAGED-QUESTIONS-RULES .", PHRASE),
      }),
    ).toEqual([]);
  });

  it("reports the module STAGED-WORDS of staged-questions.words.maude as not named STAGED-QUESTIONS-WORDS", () => {
    expect(only("kind-partner", kindFile("words", "STAGED-WORDS", PHRASE)).map(({ line, message }) => [line, message])).toEqual([
      [2, "STAGED-WORDS is the module of a words file: name it STAGED-QUESTIONS-WORDS, the module of its part and the kind"],
    ]);
  });

  it("reports the phrases still in staged-questions.maude once staged-questions.words.maude is among the files", () => {
    const files = { ...kindFile("words", "STAGED-QUESTIONS-WORDS", PHRASE), [`${PART}.maude`]: moduleOf("STAGED-QUESTIONS", PHRASE) };

    expect(only("kind-partner", files)).toEqual([
      { file: `${PART}.maude`, line: 3, rule: "kind-partner", message: `the phrases of ${PART} live in ${PART}.words.maude` },
    ]);
  });

  it("reports nothing for phrases in staged-questions.maude while there is no words file", () => {
    expect(only("kind-partner", { [`${PART}.maude`]: moduleOf("STAGED-QUESTIONS", PHRASE) })).toEqual([]);
  });

  it("reports nothing for a words file beside a part in another folder", () => {
    expect(
      only("kind-partner", { [`one/${PART}.words.maude`]: moduleOf("STAGED-QUESTIONS-WORDS", PHRASE), [`two/${PART}.maude`]: moduleOf("STAGED-QUESTIONS") }).map(
        ({ file }) => file,
      ),
    ).toEqual([`one/${PART}.words.maude`]);
  });
});
