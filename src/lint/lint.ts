import { existsSync, readFileSync } from "node:fs";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { enforceImportsCurrent } from "../imports/fetch-imports.js";
import { CONFIG_FILE, importedFiles, importsFolder, projectRoot } from "../imports/import-config.js";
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

/** What a finding says once the files it points to are left out: the same flaw points to another file when another import is read first. */
const withoutPlaces = (message: string, files: string[]): string =>
  files.reduce((text, file) => text.replace(new RegExp(`${file.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?::\\d+)?`, "g"), ""), message);

/** What two imports do to each other: a finding in a file of one that it does not have when judged without the others. No file of the project is at fault, so it is reported on the file that names the imports. */
function betweenImports(root: string, context: MaudeSource[], register: SubjectRegister | undefined): Finding[] {
  const folder = importsFolder(root);
  const copies = new Map<string, MaudeSource[]>();

  context.forEach((source) => {
    const [copy = "", ...inside] = relative(folder, source.file).split(sep);

    if (inside.length > 0) {
      copies.set(copy, [...(copies.get(copy) ?? []), source]);
    }
  });
  const sourcesOfCopies = [...copies.values()];
  const files = context.map(({ file }) => file).sort((one, other) => other.length - one.length);
  const identity = ({ file, line, rule, message }: Finding): string => `${file} ${line} ${rule} ${withoutPlaces(message, files)}`;
  const alone = sourcesOfCopies.flatMap((sources) => lintSources(sources, register, existsSync));
  const together = [
    ...lintSources(sourcesOfCopies.flat(), register, existsSync),
    ...sourcesOfCopies.flatMap((sources, index) => importClashFindings(sources, sourcesOfCopies.slice(0, index).flat())),
  ];

  const ownFlaws = new Set(alone.map(identity));

  return together
    .filter((found) => !ownFlaws.has(identity(found)))
    .map((found) => finding({ file: join(root, CONFIG_FILE), line: 1 }, "import-clash", `two imports clash at ${found.file}:${found.line} (${found.rule}): ${found.message}`));
}

export function lintFiles(files: string[], entry?: string, subjectsFile?: string): Finding[] {
  const root = files.flatMap((file) => projectRoot(dirname(resolve(file))) ?? [])[0];

  if (root !== undefined) {
    enforceImportsCurrent(root);
  }
  const imported = root === undefined ? [] : importedFiles(root);
  const ownFiles = files.filter((file) => !imported.some((other) => samePath(file, other)));
  const own = ownFiles.map(parsed);
  const context = imported.filter((file) => file.endsWith(".maude")).map(parsed);
  const registerFiles = [subjectsFile ?? registerBesideVocabulary(ownFiles), ...imported.filter((file) => basename(file) === "subjects.json")];
  const register = joinRegisters(registerFiles.flatMap((file) => (file === undefined ? [] : [loadRegister(file)])));
  /** A rule that finds two of a thing blames the later file, so the imported files go first and the project's file is the one reported. */
  const judged = lintSources([...context, ...own], register, existsSync).filter((found) => !context.some(({ file }) => file === found.file));

  return [
    ...judged,
    ...importClashFindings(own, context),
    ...(root === undefined ? [] : betweenImports(root, context, register)),
    ...indexFindings(ownFiles),
    ...(entry ? loadFindings(entry) : []),
  ];
}
