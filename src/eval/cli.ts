#!/usr/bin/env node
import { enforce } from "../enforce.js";
import { assemble, placeReference } from "./assemble.js";
import { readFileSync } from "node:fs";
import { loadPair } from "./corpus.js";
import { runConversion, type RunResult } from "./run.js";
import { summary } from "./summary.js";
import { selftest, shortfalls } from "./selftest.js";

const USAGE = `usage:
  spec-proof-eval selftest <pair folder> [variant]
  spec-proof-eval assemble <pair folder> <variant> <new folder> [--reference]
  spec-proof-eval run <pair folder> <variant> <repetition> <model> <results.jsonl>
  spec-proof-eval summary <results.jsonl>`;

const [command, pairFolder, ...rest] = process.argv.slice(2);

const MINUTES = 30;

if (command === "summary" && pairFolder) {
  const lines = readFileSync(pairFolder, "utf8").split("\n").filter(Boolean);

  console.log(summary(lines.map((line) => JSON.parse(line) as RunResult)).join("\n"));
  process.exit(0);
}
enforce(pairFolder && (command === "selftest" || command === "assemble" || command === "run"), USAGE);
const pair = loadPair(pairFolder);

if (command === "run") {
  const [variant, repetition, model, resultsFile] = rest;

  enforce(variant && repetition && model && resultsFile, USAGE);
  const { valid, notEmpty, found, falseAlarms, tokens, minutes, folder } = runConversion({ pair, variant, repetition: Number(repetition), model, resultsFile, minutes: MINUTES });

  console.log(JSON.stringify({ valid, notEmpty, found, falseAlarms: falseAlarms.length, tokens, minutes, folder }));
  process.exit(0);
}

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
