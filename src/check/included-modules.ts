import type { Statement } from "../lint/parse-maude.js";

const IMPORTS = ["including", "inc", "protecting", "pr", "extending", "ex"];
const RENAMING = /\*\s*\([^)]*\)/g;
const MODULE_NAME = /^[A-Z][A-Z0-9-]*$/;

const importedBy = ({ text }: Statement): string[] =>
  text
    .replace(RENAMING, "")
    .split(/[\s+().]+/)
    .filter((word) => MODULE_NAME.test(word));

/** The module and every module it includes, directly or through another: what a check of it can judge. */
export function includedModules(statements: Statement[], module: string): Set<string> {
  const included = new Set<string>();
  const waiting = [module];

  while (waiting.length > 0) {
    const name = waiting.pop() ?? "";

    if (included.has(name)) {
      continue;
    }
    included.add(name);
    waiting.push(...statements.filter((statement) => statement.module === name && IMPORTS.includes(statement.keyword)).flatMap(importedBy));
  }

  return included;
}
