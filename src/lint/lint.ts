import { existsSync, readFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { enforceImportsCurrent } from "../imports/fetch-imports.js";
import { importedFiles, projectRoot } from "../imports/import-config.js";
import { indexFindings } from "../index/index-lint.js";
import { runMaude } from "../maude/run-maude.js";
import { privateNameFindings, unregisteredNameFindings } from "./closed-kind-rules.js";
import { constantNameFindings } from "./constant-name-rules.js";
import { duplicateFindings } from "./duplicate-rules.js";
import { samePath } from "./file-kind.js";
import { fileKindFindings } from "./file-kind-rules.js";
import { importClashFindings } from "./import-clash-rules.js";
import { formatFindings } from "./format-rules.js";
import { namingFindings } from "./naming-rules.js";
import { ownershipFindings } from "./ownership-rules.js";
import { finding, parseMaude, type Finding, type MaudeSource } from "./parse-maude.js";
import { phraseFindings } from "./phrase-rules.js";
import { placeFindings } from "./place-rules.js";
import { sameWordsApartFindings } from "./same-words-rules.js";
import { routeFindings } from "./route-rules.js";
import { joinRegisters, loadRegister, registerBesideVocabulary, subjectFindings, type SubjectRegister } from "./subject-rules.js";
import { privateWordFindings, vocabularyStatesFindings } from "./vocabulary-rules.js";

const sameLine = (one: Finding, other: Finding): boolean => one.file === other.file && one.line === other.line;

export function lintSources(sources: MaudeSource[], register?: SubjectRegister, existsOnDisk: (file: string) => boolean = () => false): Finding[] {
  const privateWords = privateWordFindings(sources);
  const findings = [
    ...sources.flatMap(formatFindings),
    ...sources.flatMap(namingFindings),
    ...duplicateFindings(sources),
    ...phraseFindings(sources),
    ...routeFindings(sources),
    ...placeFindings(sources),
    ...ownershipFindings(sources),
    ...vocabularyStatesFindings(sources),
    ...subjectFindings(sources, register),
    ...unregisteredNameFindings(sources, register),
    ...privateNameFindings(sources, register),
    ...sameWordsApartFindings(sources),
    ...constantNameFindings(sources),
    ...fileKindFindings(sources, existsOnDisk),
  ];

  return [
    ...findings.filter((found) => found.rule !== "shared-operator-name" || !privateWords.some((word) => sameLine(word, found))),
    ...privateWords,
  ];
}

/** What Maude itself says when it loads the models: a warning or an advisory is a mistake it will not stop for. */
export const loadFindings = (entry: string): Finding[] =>
  runMaude(entry, []).complaints.map((complaint) => {
    const [, file, line] = /"([^"]+)", line (\d+)/.exec(complaint) ?? [];

    return finding(file && line ? { file: join(dirname(entry), file), line: Number(line) } : { file: entry, line: 1 }, "maude", complaint);
  });

const parsed = (file: string): MaudeSource => parseMaude(file, readFileSync(file, "utf8"));

/** The files of the models the project of these files imports: lint knows their words and judges none of them. */
function importedBeside(files: string[]): string[] {
  const root = files.flatMap((file) => projectRoot(dirname(resolve(file))) ?? [])[0];

  if (root === undefined) {
    return [];
  }
  enforceImportsCurrent(root);

  return importedFiles(root);
}

export function lintFiles(files: string[], entry?: string, subjectsFile?: string): Finding[] {
  const imported = importedBeside(files);
  const ownFiles = files.filter((file) => !imported.some((other) => samePath(file, other)));
  const own = ownFiles.map(parsed);
  const context = imported.filter((file) => file.endsWith(".maude")).map(parsed);
  const registerFiles = [subjectsFile ?? registerBesideVocabulary(ownFiles), ...imported.filter((file) => basename(file) === "subjects.json")];
  const register = joinRegisters(registerFiles.flatMap((file) => (file === undefined ? [] : [loadRegister(file)])));
  /** A rule that finds two of a thing blames the later file, so the imported files go first and the project's file is the one reported. */
  const judged = lintSources([...context, ...own], register, existsSync).filter((found) => !context.some(({ file }) => file === found.file));

  return [...judged, ...importClashFindings(own, context), ...indexFindings(ownFiles), ...(entry ? loadFindings(entry) : [])];
}
