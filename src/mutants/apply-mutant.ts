import { enforce } from "../enforce.js";
import { parseMaude } from "../lint/parse-maude.js";
import type { Mutant } from "./mutations.js";

/** The source with the mutant's statement, from the line it began on to the line that ends it, replaced by its mutated text. */
export function applyMutant(sourceText: string, { file, line, original, mutated }: Mutant): string {
  const parts: string[] = [];
  const last = parseMaude(file, sourceText)
    .lines.slice(line - 1)
    .find(({ code }) => {
      parts.push(...(code.trim() === "" ? [] : [code.trim()]));

      return parts.join(" ") === original;
    });

  enforce(last, `${file}:${line} does not hold the statement ${original}`);
  const lines = sourceText.split("\n");

  return [...lines.slice(0, line - 1), ...(mutated === "" ? [] : [mutated]), ...lines.slice(last.number)].join("\n");
}
