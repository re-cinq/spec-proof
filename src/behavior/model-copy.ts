import { isAbsolute, join, relative, resolve } from "node:path";

export const isMutantRun = ({ SPEC_PROOF_MODEL_FROM: from, SPEC_PROOF_MODEL_TO: to }: NodeJS.ProcessEnv): boolean => Boolean(from && to);

/** Where a model that `spec-proof mutants` copied lives now: a check file inside SPEC_PROOF_MODEL_FROM is read from the same place under SPEC_PROOF_MODEL_TO. */
export function modelCopyOf(checkFile: string, environment: NodeJS.ProcessEnv): string {
  const { SPEC_PROOF_MODEL_FROM: from, SPEC_PROOF_MODEL_TO: to } = environment;

  if (!from || !to) {
    return checkFile;
  }
  const inside = relative(resolve(from), resolve(checkFile));

  return inside.startsWith("..") || isAbsolute(inside) ? checkFile : join(resolve(to), inside);
}
