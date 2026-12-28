import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { commonWords } from "./common-words.js";

const modelWith = (...operators: string[]): string =>
  ["*** A model.", "fmod MODEL is", ...operators.map((line) => `  ${line}`), "endfm", ""].join("\n");

function specs(models: Record<string, string>): { files: string[]; at: (name: string) => string } {
  const root = mkdtempSync(join(tmpdir(), "words-"));
  const files = Object.entries(models).map(([path, text]) => {
    const file = join(root, path);

    mkdirSync(join(file, ".."), { recursive: true });
    writeFileSync(file, text);

    return file;
  });

  return { files, at: (name) => join(root, name) };
}

describe("commonWords", () => {
  it("lists repoOf, declared in three folders, with where and how each declares it", () => {
    const { files, at } = specs({
      "a/spec.maude": modelWith("op repoOf : String -> Fact [ctor] ."),
      "b/spec.maude": modelWith("op other : -> Fact .", "op repoOf : String State -> Fact [ctor] ."),
      "c/spec.maude": modelWith("op repoOf : Repo State -> Soup ."),
    });

    expect(commonWords(files, 3)).toEqual([
      {
        name: "repoOf",
        folders: 3,
        declarations: [
          { file: at("a/spec.maude"), line: 3, arguments: ["String"], sort: "Fact" },
          { file: at("b/spec.maude"), line: 4, arguments: ["String", "State"], sort: "Fact" },
          { file: at("c/spec.maude"), line: 3, arguments: ["Repo", "State"], sort: "Soup" },
        ],
      },
    ]);
  });

  it("leaves out a word declared in two folders when the least is 3", () => {
    const { files } = specs({
      "a/spec.maude": modelWith("op repoOf : String -> Fact ."),
      "b/spec.maude": modelWith("op repoOf : String -> Fact ."),
    });

    expect(commonWords(files, 3)).toEqual([]);
  });

  it("counts a word declared in two files of one folder as one folder", () => {
    const { files } = specs({
      "a/one.maude": modelWith("op repoOf : String -> Fact ."),
      "a/two.maude": modelWith("op repoOf : String -> Fact ."),
      "b/spec.maude": modelWith("op repoOf : String -> Fact ."),
    });

    expect(commonWords(files, 2).map(({ name, folders, declarations }) => [name, folders, declarations.length])).toEqual([["repoOf", 2, 3]]);
  });

  it("lists the word of more folders first and breaks a tie by name", () => {
    const { files } = specs({
      "a/spec.maude": modelWith("op zoneOf : -> Fact .", "op areaOf : -> Fact .", "op repoOf : -> Fact ."),
      "b/spec.maude": modelWith("op zoneOf : -> Fact .", "op areaOf : -> Fact .", "op repoOf : -> Fact ."),
      "c/spec.maude": modelWith("op repoOf : -> Fact ."),
    });

    expect(commonWords(files, 2).map(({ name }) => name)).toEqual(["repoOf", "areaOf", "zoneOf"]);
  });
});
