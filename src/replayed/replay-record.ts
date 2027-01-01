import { randomUUID } from "node:crypto";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import type { LeftOut } from "../behavior/left-out.js";
import { changedBy, statesBefore } from "../behavior/step-changes.js";
import type { ModelSteps, Step } from "../behavior/steps-of.js";

export interface ReplayRecord {
  module: string;
  /** the rules of which at least one step is compared with the code */
  replayed: string[];
  /** the facts compared with the code */
  facts: string[];
  leftOut: Required<LeftOut>;
}

export function replayRecordOf(model: ModelSteps, replayable: (key: string) => boolean, leftOut: ReplayRecord["leftOut"]): ReplayRecord {
  const facts = model.facts.filter((fact) => !Object.hasOwn(leftOut.facts, fact));
  const stateBefore = statesBefore(model);
  const compared = (step: Step): boolean => {
    const changed = changedBy(stateBefore(step), step.expected);

    return changed.length === 0 || changed.some((fact) => facts.includes(fact));
  };
  const replayed = model.steps.filter((step) => step.path.every(({ rule }) => replayable(rule)) && compared(step)).flatMap(({ path }) => path.at(-1)?.rule ?? []);

  return { module: model.module, replayed: [...new Set(replayed)], facts, leftOut };
}

/** Tells `spec-proof replayed` what one testModel call replays, when it is the one running the tests. */
export function writeReplayRecord(record: ReplayRecord, { SPEC_PROOF_REPLAYED_TO: folder }: NodeJS.ProcessEnv): void {
  if (folder) {
    writeFileSync(join(folder, `${randomUUID()}.json`), JSON.stringify(record));
  }
}
