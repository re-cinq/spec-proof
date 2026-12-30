import { describe, expect, it } from "vitest";
import { loadedFile, loadLine } from "./load-line.js";

describe("loadedFile", () => {
  it.each([
    ["load ../vocabulary/all.maude", "../vocabulary/all.maude"],
    ['load "my words/all words.maude"', "my words/all words.maude"],
    ["load my\\ words/all\\ words.maude", "my words/all words.maude"],
    ["load ../lending/spec.maude --- the older spec", "../lending/spec.maude"],
    ["load ../lending/spec.maude *** the older spec", "../lending/spec.maude"],
    ["load\t../lending/spec.maude", "../lending/spec.maude"],
  ])("reads %s as the file %s", (statement, file) => {
    expect(loadedFile(statement)).toBe(file);
  });

  it.each(["load my words/all.maude", "sort Thing .", "load"])("reads no file in %s", (statement) => {
    expect(loadedFile(statement)).toBeUndefined();
  });
});

describe("loadLine", () => {
  it("writes lending/spec.maude bare and my words/all.maude in quotes", () => {
    expect([loadLine("lending/spec.maude"), loadLine("my words/all.maude")]).toEqual(["load lending/spec.maude", 'load "my words/all.maude"']);
  });
});
