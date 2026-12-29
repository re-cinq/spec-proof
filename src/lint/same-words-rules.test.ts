import { describe, expect, it } from "vitest";
import { lintSources } from "./lint.js";
import { parseMaude } from "./parse-maude.js";

const inModule = (...body: string[]): string =>
  ["*** A model.", "fmod WORDS is", ...body.map((line) => `  ${line}`), "endfm", ""].join("\n");

const sameWords = (files: Record<string, string>) =>
  lintSources(Object.entries(files).map(([file, text]) => parseMaude(file, text))).filter(({ rule }) => rule === "same-words-apart");

describe("same-words-apart", () => {
  it("reports both equations when two spec folders word different terms with the same called string", () => {
    expect(
      sameWords({
        "specs/a/spec.maude": inModule('eq called(enrol) = "enrol" .'),
        "specs/b/spec.maude": inModule('eq called(enrolAt) = "enrol" .'),
      }),
    ).toEqual([
      {
        file: "specs/a/spec.maude",
        line: 3,
        rule: "same-words-apart",
        message: '"enrol" is also how specs/b/spec.maude:3 words enrolAt: one thing has one word, so declare it once in the shared vocabulary',
      },
      {
        file: "specs/b/spec.maude",
        line: 3,
        rule: "same-words-apart",
        message: '"enrol" is also how specs/a/spec.maude:3 words enrol: one thing has one word, so declare it once in the shared vocabulary',
      },
    ]);
  });

  it("reports the same term name worded alike in two folders", () => {
    expect(
      sameWords({
        "specs/a/spec.maude": inModule('eq described(open) = "Opens it" .'),
        "specs/b/spec.maude": inModule('eq described(open) = "Opens it" .'),
      }).map(({ file }) => file),
    ).toEqual(["specs/a/spec.maude", "specs/b/spec.maude"]);
  });

  it("reports a say equation in two folders", () => {
    expect(
      sameWords({
        "specs/a/spec.maude": inModule('eq say(x) = "ok" .'),
        "specs/b/spec.maude": inModule('eq say(y) = "ok" .'),
      }),
    ).toHaveLength(2);
  });

  it("judges called and described with the same string as different words", () => {
    expect(
      sameWords({
        "specs/a/spec.maude": inModule('eq called(x) = "open" .'),
        "specs/b/spec.maude": inModule('eq described(y) = "open" .'),
      }),
    ).toEqual([]);
  });

  it("ignores say(queued) and say(parked) worded with the empty string in two folders", () => {
    expect(
      sameWords({
        "specs/a/spec.maude": inModule('eq say(queued) = "" .'),
        "specs/b/spec.maude": inModule('eq say(parked) = "" .'),
      }),
    ).toEqual([]);
  });

  it("ignores a string built by concatenation", () => {
    expect(
      sameWords({
        "specs/a/spec.maude": inModule('eq called(x) = "en" + "rol" .'),
        "specs/b/spec.maude": inModule('eq called(y) = "en" + "rol" .'),
      }),
    ).toEqual([]);
  });

  it("ignores a conditional equation", () => {
    expect(
      sameWords({
        "specs/a/spec.maude": inModule('ceq called(x) = "enrol" if x == x .'),
        "specs/b/spec.maude": inModule('ceq called(y) = "enrol" if y == y .'),
      }),
    ).toEqual([]);
  });

  it("ignores vocabulary files", () => {
    expect(
      sameWords({
        "specs/vocabulary/words.maude": inModule('eq called(enrol) = "enrol" .'),
        "specs/b/spec.maude": inModule('eq called(enrolAt) = "enrol" .'),
      }),
    ).toEqual([]);
  });

  it("ignores two equations with the same string in one folder", () => {
    expect(
      sameWords({
        "specs/a/one.maude": inModule('eq called(enrol) = "enrol" .'),
        "specs/a/two.maude": inModule('eq called(enrolAt) = "enrol" .'),
      }),
    ).toEqual([]);
  });
});
