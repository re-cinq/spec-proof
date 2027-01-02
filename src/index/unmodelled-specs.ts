import { readdirSync, readFileSync } from "node:fs";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { CONFIG_FILE, projectRoot, readCoverage, type Coverage } from "../imports/import-config.js";
import { specTagOf } from "../links/link-spec.js";
import { finding, parseMaude, type Finding } from "../lint/parse-maude.js";
import { loadedSources } from "../maude/loaded-sources.js";

interface SpecFile {
  /** the path as findings give it, below the folder as that was given */
  file: string;
  path: string;
  /** the path from the project root, which notModelled entries are matched against */
  fromRoot: string;
}

interface StatingModel {
  file: string;
  spec: string;
  checked: boolean;
}

interface SpecFolder {
  specs: SpecFile[];
  models: StatingModel[];
}

const slashed = (path: string): string => path.split(sep).join("/");

const pathBelow = (base: string, path: string): string => slashed(relative(base, path));

function filesBelow(folder: string): string[] {
  return readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => !entry.isDirectory())
    .map((entry) => pathBelow(folder, join(entry.parentPath, entry.name)))
    .filter((file) => !file.startsWith("imports/") && !file.split("/").includes("node_modules"))
    .sort();
}

const isSpec = (file: string): boolean => file.endsWith(".md") && basename(file).toLowerCase() !== "readme.md";

function filesChecked(checkFiles: string[]): Set<string> {
  const seen = new Set<string>();

  return new Set(checkFiles.flatMap((checkFile) => loadedSources(checkFile, seen)).map(({ file }) => file));
}

function statingModel(file: string, loaded: Set<string>): StatingModel[] {
  const tag = specTagOf(parseMaude(file, readFileSync(file, "utf8")));

  return tag ? [{ file, spec: resolve(dirname(file), tag.path), checked: loaded.has(resolve(file)) }] : [];
}

function readSpecFolder(folder: string, root: string): SpecFolder {
  const files = filesBelow(folder);
  const specs = files.filter(isSpec).map((file) => {
    const path = resolve(folder, file);

    return { file: join(folder, file), path, fromRoot: pathBelow(root, path) };
  });
  const loaded = filesChecked(files.filter((file) => basename(file) === "check.maude").map((file) => join(folder, file)));
  const models = files.filter((file) => file.endsWith(".maude")).flatMap((file) => statingModel(join(folder, file), loaded));

  return { specs, models };
}

const checkedSpecs = (models: StatingModel[]): Set<string> => new Set(models.filter(({ checked }) => checked).map(({ spec }) => spec));

const covers = (entry: string, path: string): boolean => (entry.endsWith("/") ? path.startsWith(entry) : path === entry);

const hasReason = (reason: string): boolean => reason.trim() !== "";

const noModelMessage = (unchecked: StatingModel | undefined): string =>
  unchecked
    ? `${unchecked.file} states this spec, but no check.maude loads that model`
    : `no model states this spec: write its model, or name the file with a reason under notModelled in ${CONFIG_FILE}`;

function unmodelledFindings({ specs, models }: SpecFolder, notModelled: Coverage["notModelled"]): Finding[] {
  const stated = checkedSpecs(models);
  const leftOut = Object.entries(notModelled).filter(([, reason]) => hasReason(reason));

  return specs
    .filter(({ path, fromRoot }) => !stated.has(path) && !leftOut.some(([entry]) => covers(entry, fromRoot)))
    .map(({ file, path }) => finding({ file, line: 1 }, "spec-without-model", noModelMessage(models.find(({ spec }) => spec === path))));
}

/** The entries of notModelled about the folder checked: one outside it is not judged. */
const entriesBelow = (folderFromRoot: string, notModelled: Coverage["notModelled"]): Array<[string, string]> =>
  Object.entries(notModelled).filter(([entry]) => folderFromRoot === "" || entry === folderFromRoot || entry.startsWith(`${folderFromRoot}/`));

function faultOf(reason: string, covered: SpecFile[], stated: Set<string>): string | undefined {
  if (!hasReason(reason)) return "gives no reason";
  if (covered.length === 0) return "names no spec";

  return covered.every(({ path }) => stated.has(path)) ? "is no longer needed: a model states it" : undefined;
}

function idleEntryFindings(entries: Array<[string, string]>, { specs, models }: SpecFolder, configFile: string): Finding[] {
  const stated = checkedSpecs(models);

  return entries.flatMap(([entry, reason]) => {
    const fault = faultOf(reason, specs.filter(({ fromRoot }) => covers(entry, fromRoot)), stated);

    return fault ? [finding({ file: configFile, line: 1 }, "not-modelled", `notModelled "${entry}" ${fault}`)] : [];
  });
}

/** The specs in a folder that no checked model states, and the entries of notModelled that no longer do anything. */
export function unmodelledSpecs(folder: string): Finding[] {
  const root = projectRoot(folder);
  const { everySpecModelled, notModelled } = readCoverage(root);

  if (!everySpecModelled) return [];
  const base = root ?? resolve(folder);
  const contents = readSpecFolder(folder, base);
  const entries = entriesBelow(pathBelow(base, resolve(folder)), notModelled);
  const findings = [...unmodelledFindings(contents, notModelled), ...idleEntryFindings(entries, contents, join(base, CONFIG_FILE))];

  return findings.sort((left, right) => left.file.localeCompare(right.file));
}
