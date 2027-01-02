import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { enforce } from "../enforce.js";

export interface ProjectConfig {
  specs: string;
  imports: string[];
}

export interface Coverage {
  everySpecModelled: boolean;
  /** per file, or folder ending in /, as seen from the project root, why it has no model */
  notModelled: Record<string, string>;
}

export interface ImportSource {
  name: string;
  git: string;
  ref: string;
}

export const CONFIG_FILE = "spec-proof.json";
export const MARKER_FILE = "import.json";
export const IMPORTS_LOADER = "all.maude";

const above = (folder: string): string[] => {
  const path = resolve(folder);

  return dirname(path) === path ? [path] : [path, ...above(dirname(path))];
};

/** The nearest folder, this one or one above it, that holds a spec-proof.json of its own: a fetched copy holds the one of its repository and is no project. */
export const projectRoot = (from: string): string | undefined =>
  above(from).find((folder) => existsSync(join(folder, CONFIG_FILE)) && !existsSync(join(folder, MARKER_FILE)));

export const readSettings = (file: string): Record<string, unknown> => JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>;

export function configOf(file: string, settings: Record<string, unknown>): ProjectConfig {
  const { specs, imports } = settings;

  enforce(
    typeof specs === "string" && Array.isArray(imports) && imports.every((entry) => typeof entry === "string"),
    `${file} is not JSON of the form { "specs": "<folder>", "imports": ["<package>", ...] }`,
  );

  return { specs, imports: imports as string[] };
}

export function readConfig(root: string): ProjectConfig {
  const file = join(root, CONFIG_FILE);

  return configOf(file, readSettings(file));
}

const isReasons = (value: unknown): value is Record<string, string> =>
  typeof value === "object" && value !== null && !Array.isArray(value) && Object.values(value).every((reason) => typeof reason === "string");

/** The settings on specs without a model, which a folder outside any project has by default. */
export function readCoverage(root: string | undefined): Coverage {
  if (root === undefined) return { everySpecModelled: true, notModelled: {} };
  const file = join(root, CONFIG_FILE);
  const settings = readSettings(file);
  const { everySpecModelled = true, notModelled = {} } = settings;

  configOf(file, settings);
  enforce(typeof everySpecModelled === "boolean", `${file}: everySpecModelled is true or false`);
  enforce(isReasons(notModelled), `${file}: notModelled is of the form { "<file or folder/>": "<reason>" }`);

  return { everySpecModelled, notModelled };
}

export const importsFolder = (root: string): string => join(root, readConfig(root).specs, "imports");

/** Every file of the copies the project fetched. */
export function importedFiles(root: string): string[] {
  const folder = importsFolder(root);

  return existsSync(folder)
    ? readdirSync(folder, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => join(entry.parentPath, entry.name))
    : [];
}

const repositoryName = (git: string): string => basename(git.replace(/\/+$/, "")).replace(/\.git$/, "");

interface Manifest {
  version?: string;
  repository?: string | { url?: string };
}

function installedManifest(root: string, packageName: string): Manifest | undefined {
  const file = above(root)
    .map((folder) => join(folder, "node_modules", packageName, "package.json"))
    .find((candidate) => existsSync(candidate));

  return file === undefined ? undefined : (JSON.parse(readFileSync(file, "utf8")) as Manifest);
}

const REPOSITORY_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

/** A source git can be given as it is: its name is one plain folder name, and neither its address nor its ref reads as an option. */
function safeSource(entry: string, source: ImportSource): ImportSource {
  enforce(
    REPOSITORY_NAME.test(source.name) && source.name !== IMPORTS_LOADER && !source.git.startsWith("-") && source.ref !== "" && !source.ref.startsWith("-"),
    `${entry} does not name a repository and a ref spec-proof can fetch: ${source.git} at ${source.ref}`,
  );

  return source;
}

/** Where the models of an entry are: an address#ref entry says so itself, a package name is looked up in what the project has installed. */
export function sourceOf(root: string, entry: string): ImportSource {
  const refAt = entry.indexOf("#");

  if (refAt >= 0) {
    const address = entry.slice(0, refAt);

    return safeSource(entry, { name: repositoryName(address), git: address, ref: entry.slice(refAt + 1) });
  }
  const manifest = installedManifest(root, entry);

  enforce(manifest, `${entry} is not installed under ${root}: install it, or name its models as "<git address>#<ref>" in spec-proof.json`);
  const { version, repository } = manifest;
  const git = (typeof repository === "string" ? repository : repository?.url)?.replace(/^git\+/, "");

  enforce(git && version, `${entry} does not say where its repository is: name its models as "<git address>#<ref>" in spec-proof.json`);

  return safeSource(entry, { name: repositoryName(git), git, ref: `v${version}` });
}
