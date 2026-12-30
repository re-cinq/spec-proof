import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { checkSpec } from "../check/check-spec.js";
import { writeIndex } from "../index/index-folder.js";
import { fetchImports } from "./fetch-imports.js";

const LENDING_CHECK = [
  "*** What the check of the lending spec runs.",
  "load spec-proof.maude",
  "load ../vocabulary/all.maude",
  "load spec.maude",
  "",
  "mod LENDING-CHECK is",
  "  including LENDING .",
  "  including STORY .",
  "  vars SOUP : Soup .",
  '  eq checked = "lending" .',
  '  eq start("library") = member(Member.anna) member(Member.ben) book(Shelf.onShelf) .',
  "  eq said(SOUP) = lendingSaid(SOUP) .",
  "endm",
  "",
].join("\n");

const RESERVATIONS_CHECK = readFileSync("examples/library/check.maude", "utf8")
  .replace("load ../../kernel/all.maude", "load spec-proof.maude")
  .replace("load vocabulary/all.maude\nload lending/spec.maude", "load ../imports/all.maude")
  .replace("load reservations/spec.maude", "load spec.maude");

const git = (folder: string, ...parameters: string[]) =>
  spawnSync("git", ["-c", "user.name=tester", "-c", "user.email=tester@example.org", "-c", "commit.gpgsign=false", ...parameters], { cwd: folder });

/** A repository named library that holds the lending spec of the example and shares it. */
function lendingRepository(): string {
  const repository = join(mkdtempSync(join(tmpdir(), "spec-proof-exporter-")), "library");
  const specs = join(repository, "specs");

  mkdirSync(join(specs, "lending"), { recursive: true });
  cpSync("examples/library/vocabulary", join(specs, "vocabulary"), { recursive: true });
  cpSync("examples/library/lending/spec.maude", join(specs, "lending", "spec.maude"));
  writeFileSync(join(specs, "lending", "check.maude"), LENDING_CHECK);
  writeIndex(specs);
  git(repository, "init", "--quiet");
  git(repository, "add", "--all");
  git(repository, "commit", "--quiet", "--message", "lending");
  git(repository, "tag", "v1.0.0");

  return repository;
}

describe("a project that imports the lending spec of another repository", () => {
  it("judges every statement as the library example does, where both specs sit in one folder: lending:L4 amended by reservations:R3, and needed", () => {
    const root = mkdtempSync(join(tmpdir(), "spec-proof-importer-"));
    const reservations = join(root, "specs", "reservations");

    mkdirSync(reservations, { recursive: true });
    writeFileSync(join(root, "spec-proof.json"), JSON.stringify({ specs: "specs", imports: [`${lendingRepository()}#v1.0.0`] }));
    cpSync("examples/library/reservations/spec.maude", join(reservations, "spec.maude"));
    writeFileSync(join(reservations, "check.maude"), RESERVATIONS_CHECK);
    fetchImports(root);

    const judgementsOf = (checkFile: string) =>
      checkSpec({ checkFile, module: "LIBRARY-CHECK" }).judgements.map(({ pass, verdict, subject, by }) => ({ pass, verdict, subject, by }));
    const judgements = judgementsOf(join(reservations, "check.maude"));

    expect(judgements).toEqual(judgementsOf("examples/library/check.maude"));
    expect(judgements.filter(({ subject }) => subject === "lending:L4").map(({ pass, verdict, by }) => ({ pass, verdict, by }))).toEqual([
      { pass: "holes", verdict: "amends", by: "reservations:R3" },
      { pass: "amendments", verdict: "needed", by: "reservations:R3" },
    ]);
  }, 60_000);
});
