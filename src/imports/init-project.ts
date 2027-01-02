import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { modelsUnder } from "../index/index-folder.js";
import { fetchImports, type FetchedImport } from "./fetch-imports.js";
import { CONFIG_FILE, configOf, readSettings, type ProjectConfig } from "./import-config.js";

const NOT_SPECS = ["node_modules"];

/** The folder of the root that holds a vocabulary or models; specs when none does yet. */
const specsFolderOf = (root: string): string =>
  readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith(".") && !NOT_SPECS.includes(entry.name))
    .map(({ name }) => name)
    .find((name) => existsSync(join(root, name, "vocabulary")) || modelsUnder(join(root, name)).length > 0) ?? "specs";

/** The packages the project itself names as its dependencies: what a person is offered to import models from. */
export function dependenciesOf(root: string): string[] {
  const file = join(root, "package.json");
  const { dependencies = {}, devDependencies = {} } = existsSync(file)
    ? (JSON.parse(readFileSync(file, "utf8")) as { dependencies?: Record<string, string>; devDependencies?: Record<string, string> })
    : {};

  return Object.keys({ ...dependencies, ...devDependencies }).sort();
}

/** Sets a project up on its first run, asking which packages it imports models from when none is given, and fetches the imports on every run. */
export function initProject(root: string, packages: string[], ask: (candidates: string[]) => string[]): { config: ProjectConfig; fetched: FetchedImport[] } {
  const file = join(root, CONFIG_FILE);
  const written = existsSync(file) ? readSettings(file) : undefined;
  const known =
    written === undefined
      ? { specs: specsFolderOf(root), imports: packages.length > 0 ? [] : ask(dependenciesOf(root)) }
      : configOf(file, written);
  const config = { specs: known.specs, imports: [...new Set([...known.imports, ...packages])] };

  writeFileSync(file, `${JSON.stringify({ ...written, ...config }, null, 2)}\n`);

  return { config, fetched: fetchImports(root) };
}
