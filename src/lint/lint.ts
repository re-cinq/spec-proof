import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { runMaude } from "../maude/run-maude.js";
import { privateNameFindings, unregisteredNameFindings } from "./closed-kind-rules.js";
import { constantNameFindings } from "./constant-name-rules.js";
import { duplicateFindings } from "./duplicate-rules.js";
import { formatFindings } from "./format-rules.js";
import { namingFindings } from "./naming-rules.js";
import { ownershipFindings } from "./ownership-rules.js";
import { finding, parseMaude, type Finding, type MaudeSource } from "./parse-maude.js";
import { phraseFindings } from "./phrase-rules.js";
import { placeFindings } from "./place-rules.js";
import { sameWordsApartFindings } from "./same-words-rules.js";
import { routeFindings } from "./route-rules.js";
import { loadRegister, registerBesideVocabulary, subjectFindings, type SubjectRegister } from "./subject-rules.js";
import { privateWordFindings, vocabularyStatesFindings } from "./vocabulary-rules.js";

const sameLine = (one: Finding, other: Finding): boolean => one.file === other.file && one.line === other.line;

export function lintSources(sources: MaudeSource[], register?: SubjectRegister): Finding[] {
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

export function lintFiles(files: string[], entry?: string, subjectsFile?: string): Finding[] {
  const sources = files.map((file) => parseMaude(file, readFileSync(file, "utf8")));
  const registerFile = subjectsFile ?? registerBesideVocabulary(files);
  const register = registerFile === undefined ? undefined : loadRegister(registerFile);

  return [...lintSources(sources, register), ...(entry ? loadFindings(entry) : [])];
}
