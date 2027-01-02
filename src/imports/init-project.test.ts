import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { initProject } from "./init-project.js";

const emptyRoot = (): string => mkdtempSync(join(tmpdir(), "spec-proof-init-"));

const neverAsked = (): string[] => {
  throw new Error("asked");
};

describe("initProject", () => {
  it("writes spec-proof.json with the folder models, which holds a vocabulary, and what the person answered", () => {
    const root = emptyRoot();

    mkdirSync(join(root, "models", "vocabulary"), { recursive: true });

    expect(initProject(root, [], () => [])).toEqual({ config: { specs: "models", imports: [] }, fetched: [] });
    expect(JSON.parse(readFileSync(join(root, "spec-proof.json"), "utf8"))).toEqual({ specs: "models", imports: [] });
    expect(readFileSync(join(root, "models", "imports", ".gitignore"), "utf8")).toBe("*\n");
  });

  it("offers the person the dependencies and devDependencies of package.json, by name", () => {
    const root = emptyRoot();
    const offered: string[][] = [];

    writeFileSync(join(root, "package.json"), JSON.stringify({ dependencies: { shelves: "2.0.0" }, devDependencies: { books: "1.0.0" } }));
    initProject(root, [], (candidates) => {
      offered.push(candidates);

      return [];
    });

    expect(offered).toEqual([["books", "shelves"]]);
  });

  it("sets up the folder specs in a root that holds no model yet", () => {
    const root = emptyRoot();

    expect(initProject(root, [], () => []).config.specs).toBe("specs");
    expect(existsSync(join(root, "specs", "imports", "all.maude"))).toBe(true);
  });

  it("asks nothing on a later run and keeps what the file declares", () => {
    const root = emptyRoot();

    writeFileSync(join(root, "spec-proof.json"), JSON.stringify({ specs: "models", imports: [] }));

    expect(initProject(root, [], neverAsked).config).toEqual({ specs: "models", imports: [] });
  });

  it("asks nothing when a package is given, and refuses shelves, which is not installed, after writing it down", () => {
    const root = emptyRoot();

    expect(() => initProject(root, ["shelves"], neverAsked)).toThrow(
      new Error(`shelves is not installed under ${root}: install it, or name its models as "<git address>#<ref>" in spec-proof.json`),
    );
    expect(JSON.parse(readFileSync(join(root, "spec-proof.json"), "utf8"))).toEqual({ specs: "specs", imports: ["shelves"] });
  });

  it("keeps everySpecModelled false and the notModelled reason of specs/lending/ when it rewrites spec-proof.json", () => {
    const root = emptyRoot();
    const written = { specs: "specs", imports: [], everySpecModelled: false, notModelled: { "specs/lending/": "prose only" } };

    writeFileSync(join(root, "spec-proof.json"), JSON.stringify(written));
    initProject(root, [], neverAsked);

    expect(JSON.parse(readFileSync(join(root, "spec-proof.json"), "utf8"))).toEqual(written);
  });

  it('keeps the unknown setting owner "library" when it rewrites spec-proof.json', () => {
    const root = emptyRoot();
    const written = { specs: "specs", imports: [], owner: "library" };

    writeFileSync(join(root, "spec-proof.json"), JSON.stringify(written));
    initProject(root, [], neverAsked);

    expect(JSON.parse(readFileSync(join(root, "spec-proof.json"), "utf8"))).toEqual(written);
  });
});
