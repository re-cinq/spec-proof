import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { lintFiles } from "./lint.js";

const STATIONS = { stations: { sort: "Station", names: ["enrol", "author"] } };

const inModule = (...body: string[]): string =>
  ["*** A model.", "fmod STATIONS is", ...body.map((line) => `  ${line}`), "endfm", ""].join("\n");

interface Project {
  spec: string;
  words: string;
  register: string;
}

function projectWith(specBody: string[], vocabularyBody: string[] = ["sort Station ."], register: unknown = STATIONS): Project {
  const folder = mkdtempSync(join(tmpdir(), "closed-kinds-"));
  mkdirSync(join(folder, "vocabulary"));
  mkdirSync(join(folder, "jobs"));
  const spec = join(folder, "jobs", "spec.maude");
  const words = join(folder, "vocabulary", "words.maude");
  const registerFile = join(folder, "vocabulary", "subjects.json");

  writeFileSync(spec, inModule(...specBody));
  writeFileSync(words, inModule(...vocabularyBody));
  writeFileSync(registerFile, JSON.stringify(register));

  return { spec, words, register: registerFile };
}

const closed = (files: string[], rule: string, register: string) => lintFiles(files, undefined, register).filter((found) => found.rule === rule);

describe("register kinds", () => {
  it("accepts a kind with a sort and no pattern", () => {
    const { spec, words, register } = projectWith([], ["sort Station ."]);

    expect(() => lintFiles([spec, words], undefined, register)).not.toThrow();
  });

  it.each([
    { name: "a kind with neither pattern nor sort", entry: { names: [] }, reason: /stations.*pattern.*sort/ },
    { name: "a sort that is no string", entry: { sort: 3, names: [] }, reason: /stations.*"sort".*string/ },
  ])("stops with one clear error for $name", ({ entry, reason }) => {
    const { spec, register } = projectWith([], ["sort Station ."], { stations: entry });

    expect(() => lintFiles([spec], undefined, register)).toThrow(reason);
  });

  it("judges no subject by a kind that has only a sort", () => {
    const { spec, register } = projectWith(['eq said = says("jobs:J1", "enrol", "status", "200") .']);

    expect(closed([spec], "unregistered-subject", register)).toEqual([]);
  });
});

describe("unregistered-name", () => {
  it("reports a constant of the closed sort whose spoken name is not in the register", () => {
    const { spec, words, register } = projectWith(["op enrolAt : -> Station [ctor] .", 'eq called(enrolAt) = "enrolment" .']);

    expect(closed([spec, words], "unregistered-name", register)).toEqual([
      {
        file: spec,
        line: 3,
        rule: "unregistered-name",
        message: `enrolAt, called "enrolment", is not in the register of stations (${register})`,
      },
    ]);
  });

  it("reports a constant of the closed sort that has no called equation", () => {
    const { spec, register } = projectWith(["op enrolAt : -> Station [ctor] ."]);

    expect(closed([spec], "unregistered-name", register)).toEqual([
      {
        file: spec,
        line: 3,
        rule: "unregistered-name",
        message: `enrolAt is of the closed kind stations and has no called(enrolAt) = "<name>" equation, so it cannot be checked against the register (${register})`,
      },
    ]);
  });

  it("reports a constant whose called equation joins pieces as having no plain name", () => {
    const { spec, register } = projectWith(["op enrolAt : -> Station [ctor] .", 'eq called(enrolAt) = "en" + "rol" .']);

    expect(closed([spec], "unregistered-name", register)).toMatchObject([{ message: expect.stringContaining("has no called(enrolAt)") }]);
  });

  it("judges a constant declared in the vocabulary by a called equation in a spec", () => {
    const { spec, words, register } = projectWith(['eq called(enrol) = "enrol" .'], ["sort Station .", "op enrol : -> Station [ctor] ."]);

    expect(closed([spec, words], "unregistered-name", register)).toEqual([]);
  });

  it("judges a registered constant declared in the vocabulary, with its called equation, as clean", () => {
    const { words, register } = projectWith([], ["sort Station .", "op enrol : -> Station [ctor] .", 'eq called(enrol) = "enrol" .']);

    expect(closed([words], "unregistered-name", register)).toEqual([]);
  });

  it("judges no operator with arguments of the closed sort", () => {
    const { spec, register } = projectWith(["op stationOf : Job -> Station ."]);

    expect(closed([spec], "unregistered-name", register)).toEqual([]);
  });

  it("judges nothing when no kind has a sort", () => {
    const { spec, register } = projectWith(["op enrolAt : -> Station [ctor] ."], ["sort Station ."], { stations: { pattern: "^x", names: [] } });

    expect(closed([spec], "unregistered-name", register)).toEqual([]);
  });

  it("judges nothing when there is no register", () => {
    const { spec } = projectWith(["op enrolAt : -> Station [ctor] ."]);

    expect(lintFiles([spec]).filter(({ rule }) => rule === "unregistered-name")).toEqual([]);
  });
});

describe("private-name", () => {
  it("reports a constant of the closed sort declared outside the vocabulary", () => {
    const { spec, words, register } = projectWith(["op enrolAt : -> Station [ctor] .", 'eq called(enrolAt) = "enrol" .']);

    expect(closed([spec, words], "private-name", register)).toEqual([
      {
        file: spec,
        line: 3,
        rule: "private-name",
        message: `enrolAt is one of the stations, a closed kind (${register}): declare it once in the shared vocabulary, so every spec uses the same word`,
      },
    ]);
  });

  it("judges a constant declared in the vocabulary as fine", () => {
    const { words, register } = projectWith([], ["sort Station .", "op enrol : -> Station [ctor] ."]);

    expect(closed([words], "private-name", register)).toEqual([]);
  });

  it("judges an operator with arguments of the closed sort as fine", () => {
    const { spec, register } = projectWith(["op stationOf : Job -> Station ."]);

    expect(closed([spec], "private-name", register)).toEqual([]);
  });

  it("judges nothing when no kind has a sort", () => {
    const { spec, register } = projectWith(["op enrolAt : -> Station [ctor] ."], ["sort Station ."], { stations: { pattern: "^x", names: [] } });

    expect(closed([spec], "private-name", register)).toEqual([]);
  });
});
