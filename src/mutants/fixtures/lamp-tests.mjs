import { readFileSync } from "node:fs";
import { join } from "node:path";

const copy = process.env.SPEC_PROOF_MODEL_TO;
const kept = copy === undefined || readFileSync(join(copy, "check.maude"), "utf8").includes("[switch-on]");

process.exit(kept ? 0 : 1);
