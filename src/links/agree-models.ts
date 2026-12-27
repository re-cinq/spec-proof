import { readFileSync, writeFileSync } from "node:fs";
import { parseMaude } from "../lint/parse-maude.js";
import { modelHashOf, tagsOf } from "./link-spec.js";

const SPEC_HASH_STAMP = /^(\s*\*\*\* @stmt \S+ @[0-9a-f]{8})(?: =[0-9a-f]{8})?(?=\s|$)/;

/** Writes, on every tag whose spec hash is stamped, the hash of the model text it covers now. */
export function agreeModels(modelFiles: string[]): void {
  for (const file of modelFiles) {
    const text = readFileSync(file, "utf8");
    const source = parseMaude(file, text);
    const lines = text.split("\n");

    for (const tag of tagsOf(source)) {
      lines[tag.line - 1] = (lines[tag.line - 1] ?? "").replace(SPEC_HASH_STAMP, `$1 =${modelHashOf(tag, source)}`);
    }
    writeFileSync(file, lines.join("\n"));
  }
}
