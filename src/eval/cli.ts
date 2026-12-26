#!/usr/bin/env node
import { enforce } from "../enforce.js";
import { assemble, placeReference } from "./assemble.js";
import { loadPair } from "./corpus.js";
import { selftest, shortfalls } from "./selftest.js";

const USAGE = `usage:
  spec-proof-eval selftest <pair folder> [variant]
  spec-proof-eval assemble <pair folder> <variant> <new folder> [--reference]`;

const [command, pairFolder, ...rest] = process.argv.slice(2);

enforce(pairFolder && (command === "selftest" || command === "assemble"), USAGE);
const pair = loadPair(pairFolder);

if (command === "assemble") {
  const [variant, folder] = rest;

  enforce(variant && folder, USAGE);
  const work = assemble(pair, variant, folder);

  if (rest.includes("--reference")) {
    placeReference(pair, variant, work);
  }
  console.log(`spec-proof check ${work.check} ${work.module}`);
  process.exit(0);
}

const scores = selftest(pair, rest[0]);
const failing = scores.filter((scored) => shortfalls(scored).length > 0);

for (const scored of scores) {
  const wrong = shortfalls(scored);

  console.log(`${wrong.length === 0 ? "ok    " : "WRONG "} ${pair.name}/${scored.variant}  ${scored.statements} statements, ${scored.states} states, ${scored.findings.length} findings`);
  wrong.forEach((line) => console.log(`         ${line}`));
}
console.log(failing.length === 0 ? `${scores.length} variants, the scorer agrees with every reference` : `${failing.length} of ${scores.length} variants to fix`);
process.exit(failing.length === 0 ? 0 : 1);
