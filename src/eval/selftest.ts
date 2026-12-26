import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { assemble, placeReference } from "./assemble.js";
import { ORIGINAL, variantsOf, type Pair } from "./corpus.js";
import { score, type Score } from "./score.js";

/** What is wrong with one reference score; nothing when the reference is valid, not empty, finds its mutant and raises no false alarm. */
export const shortfalls = (scored: Score): string[] => [
  ...scored.problems,
  ...(scored.valid ? [] : ["not valid"]),
  ...(scored.notEmpty ? [] : ["empty in part"]),
  ...(scored.found === false ? ["the mutant is not found on the statement it changes"] : []),
  ...scored.falseAlarms.map(({ verdict, subject }) => `false alarm: ${verdict} ${subject}`),
];

/** Scores every reference model of a pair as if a converter had written it: the scorer and the corpus are only trusted when all come back clean. */
export function selftest(pair: Pair, only?: string): Score[] {
  return variantsOf(pair)
    .filter((variant) => !only || variant === only)
    .map((variant) => {
      const folder = mkdtempSync(join(tmpdir(), `spec-proof-${pair.name}-${variant}-`));
      const work = assemble(pair, variant, folder);

      placeReference(pair, variant, work);
      const scored = score(pair, variant, work);

      rmSync(folder, { recursive: true });

      return scored;
    });
}

export const isOriginal = (scored: Score): boolean => scored.variant === ORIGINAL;
