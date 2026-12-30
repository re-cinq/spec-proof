import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { projectRoot, readConfig, sourceOf } from "./import-config.js";

function project(config: unknown): string {
  const root = mkdtempSync(join(tmpdir(), "spec-proof-config-"));

  writeFileSync(join(root, "spec-proof.json"), JSON.stringify(config));

  return root;
}

function install(root: string, name: string, manifest: unknown): void {
  mkdirSync(join(root, "node_modules", name), { recursive: true });
  writeFileSync(join(root, "node_modules", name, "package.json"), JSON.stringify(manifest));
}

describe("projectRoot", () => {
  it("finds the folder of spec-proof.json from specs/lending below it", () => {
    const root = project({ specs: "specs", imports: [] });

    mkdirSync(join(root, "specs", "lending"), { recursive: true });

    expect(projectRoot(join(root, "specs", "lending"))).toBe(root);
  });

  it("finds the project, not the copy of floor, from a folder of that copy which holds the spec-proof.json of floor", () => {
    const root = project({ specs: "specs", imports: [] });
    const copy = join(root, "specs", "imports", "floor");

    mkdirSync(join(copy, "specs"), { recursive: true });
    writeFileSync(join(copy, "spec-proof.json"), JSON.stringify({ specs: "specs", imports: [] }));
    writeFileSync(join(copy, "import.json"), "{}");

    expect(projectRoot(join(copy, "specs"))).toBe(root);
  });

  it("finds nothing above a folder with no spec-proof.json", () => {
    expect(projectRoot(mkdtempSync(join(tmpdir(), "spec-proof-bare-")))).toBeUndefined();
  });
});

describe("readConfig", () => {
  it("reads the specs folder and the imports", () => {
    expect(readConfig(project({ specs: "models", imports: ["floor-client"] }))).toEqual({ specs: "models", imports: ["floor-client"] });
  });

  it("refuses imports that are not a list of strings", () => {
    const root = project({ specs: "specs", imports: { floor: true } });

    expect(() => readConfig(root)).toThrow(
      new Error(`${join(root, "spec-proof.json")} is not JSON of the form { "specs": "<folder>", "imports": ["<package>", ...] }`),
    );
  });
});

describe("sourceOf", () => {
  it("reads the address and the tag v0.24.1 from the installed @re-cinq/floor-client", () => {
    const root = project({ specs: "specs", imports: [] });

    install(root, "@re-cinq/floor-client", {
      version: "0.24.1",
      repository: { type: "git", url: "git+https://github.com/re-cinq/floor.git", directory: "packages/client" },
    });

    expect(sourceOf(root, "@re-cinq/floor-client")).toEqual({ name: "floor", git: "https://github.com/re-cinq/floor.git", ref: "v0.24.1" });
  });

  it("finds a package installed in a folder above the project", () => {
    const root = project({ specs: "specs", imports: [] });
    const inner = join(root, "apps", "api");

    mkdirSync(inner, { recursive: true });
    install(root, "shelves", { version: "2.0.0", repository: "https://example.org/books/shelves.git" });

    expect(sourceOf(inner, "shelves")).toEqual({ name: "shelves", git: "https://example.org/books/shelves.git", ref: "v2.0.0" });
  });

  it("reads an address#ref entry as written", () => {
    expect(sourceOf("/nowhere", "https://example.org/books/shelves.git#1f2e3d")).toEqual({
      name: "shelves",
      git: "https://example.org/books/shelves.git",
      ref: "1f2e3d",
    });
  });

  it("keeps the whole ref release#candidate after the first #", () => {
    expect(sourceOf("/nowhere", "/repositories/shelves#release#candidate").ref).toBe("release#candidate");
  });

  it("refuses a repository named all.maude, the name of the generated loader", () => {
    expect(() => sourceOf("/nowhere", "/repositories/all.maude#v1.0.0")).toThrow(
      new Error("/repositories/all.maude#v1.0.0 does not name a repository and a ref spec-proof can fetch: /repositories/all.maude at v1.0.0"),
    );
  });

  it("refuses a package that is not installed, naming it", () => {
    const root = project({ specs: "specs", imports: [] });

    expect(() => sourceOf(root, "shelves")).toThrow(
      new Error(`shelves is not installed under ${root}: install it, or name its models as "<git address>#<ref>" in spec-proof.json`),
    );
  });

  it("refuses an installed package that names no repository", () => {
    const root = project({ specs: "specs", imports: [] });

    install(root, "shelves", { version: "2.0.0" });

    expect(() => sourceOf(root, "shelves")).toThrow(
      new Error(`shelves does not say where its repository is: name its models as "<git address>#<ref>" in spec-proof.json`),
    );
  });
});
