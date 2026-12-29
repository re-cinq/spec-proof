import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { lintFiles } from "../lint/lint.js";
import { indexFile, writeIndex } from "./index-folder.js";
import { fixIndexes } from "./index-lint.js";

function root(): { folder: string; check: string } {
  const folder = mkdtempSync(join(tmpdir(), "spec-proof-index-lint-"));

  mkdirSync(join(folder, "lending"));
  writeFileSync(join(folder, "lending", "check.maude"), "*** A check.\n");

  return { folder, check: join(folder, "lending", "check.maude") };
}

const staleRules = (files: string[]): string[] => lintFiles(files).filter(({ rule }) => rule === "stale-index").map(({ file }) => file);

describe("lint on the files of a model whose folder sits under a generated index", () => {
  it("finds nothing to fix in a generated all.maude, linted itself", () => {
    const { folder } = root();

    writeIndex(folder);

    expect(lintFiles([indexFile(folder)])).toEqual([]);
  });

  it("reports the all.maude above lending/check.maude once a second model is added", () => {
    const { folder, check } = root();

    writeIndex(folder);
    mkdirSync(join(folder, "billing"));
    writeFileSync(join(folder, "billing", "check.maude"), "*** A check.\n");

    expect(staleRules([check])).toEqual([indexFile(folder)]);
  });

  it("reports an index once for two files of two models under it", () => {
    const { folder, check } = root();

    writeIndex(folder);
    mkdirSync(join(folder, "billing"));
    writeFileSync(join(folder, "billing", "check.maude"), "*** A check.\n");

    expect(staleRules([check, join(folder, "billing", "check.maude")])).toEqual([indexFile(folder)]);
  });

  it("leaves a hand-written all.maude alone", () => {
    const { folder, check } = root();

    writeFileSync(indexFile(folder), "*** Loads what a person chose.\nload lending/check.maude\nload more.maude\n");

    expect(staleRules([check])).toEqual([]);
  });

  it("reports nothing when no all.maude is above", () => {
    expect(staleRules([root().check])).toEqual([]);
  });
});

describe("fixIndexes", () => {
  it("rewrites the stale generated all.maude above and gives its path", () => {
    const { folder, check } = root();

    writeIndex(folder);
    writeFileSync(indexFile(folder), `${readFileSync(indexFile(folder), "utf8")}load gone/check.maude\n`);

    expect(fixIndexes([check])).toEqual([indexFile(folder)]);
    expect(staleRules([check])).toEqual([]);
  });

  it("creates no all.maude where there is none", () => {
    const { folder, check } = root();

    expect(fixIndexes([check])).toEqual([]);
    expect(existsSync(indexFile(folder))).toBe(false);
  });

  it("leaves a hand-written all.maude as it was", () => {
    const { folder, check } = root();

    writeFileSync(indexFile(folder), "*** By hand.\nload lending/check.maude\n");
    fixIndexes([check]);

    expect(readFileSync(indexFile(folder), "utf8")).toBe("*** By hand.\nload lending/check.maude\n");
  });
});
