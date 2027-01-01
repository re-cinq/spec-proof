import { randomUUID } from "node:crypto";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import type { LeftOut } from "../behavior/left-out.js";

export interface ReplayRecord {
  module: string;
  /** the absolute paths of the check file and of every file it loads */
  files: string[];
  /** the rules of which at least one step is compared with the code */
  replayed: string[];
  /** the facts compared with the code */
  facts: string[];
  leftOut: Required<LeftOut>;
}

/** Tells `spec-proof replayed` what one testModel call replays, when it is the one running the tests. */
export function writeReplayRecord(record: ReplayRecord, { SPEC_PROOF_REPLAYED_TO: folder }: NodeJS.ProcessEnv): void {
  if (folder) {
    writeFileSync(join(folder, `${randomUUID()}.json`), JSON.stringify(record));
  }
}
