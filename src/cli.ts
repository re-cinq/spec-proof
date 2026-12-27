#!/usr/bin/env node
import { checkSpec } from "./check/check-spec.js";
import { reportText } from "./check/report-text.js";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { enforce } from "./enforce.js";
import { linkSpecs, statedByExampleOnly, stampedModel } from "./links/link-spec.js";
import { lintFiles } from "./lint/lint.js";
import { KERNEL_FOLDER } from "./maude/run-maude.js";
import { tellStory } from "./story/tell-story.js";

const USAGE = `usage:
  spec-proof lint [--load <check.maude>] <file.maude>...
  spec-proof check [--json] <check.maude> <CHECK-MODULE>
  spec-proof links [--fix] [--json] <spec.maude>...
  spec-proof story <check.maude> <CHECK-MODULE> <start> <statement>
  spec-proof kernel
  spec-proof version`;

function lint(parameters: string[]): number {
  const loadAt = parameters.indexOf("--load");
  const entry = loadAt < 0 ? undefined : parameters[loadAt + 1];
  const files = parameters.filter((_, index) => loadAt < 0 || (index !== loadAt && index !== loadAt + 1));
  const missing = [...files, ...(entry ? [entry] : [])].filter((file) => !existsSync(file));

  enforce(missing.length === 0, `no such file: ${missing.join(", ")}`);
  const findings = lintFiles(files, entry);

  for (const { file, line, rule, message } of findings) {
    console.log(`${file}:${line}  ${rule}  ${message}`);
  }
  console.log(findings.length === 0 ? `${files.length} files, nothing to fix` : `${findings.length} to fix`);

  return findings.length === 0 ? 0 : 1;
}

function story(parameters: string[]): number {
  const [checkFile, module, start, statement] = parameters;

  enforce(checkFile && module && start && statement, USAGE);
  console.log(tellStory({ checkFile, module, start, statement }).join("\n"));

  return 0;
}

function check(parameters: string[]): number {
  const [checkFile, module] = parameters.filter((parameter) => parameter !== "--json");

  enforce(checkFile && module, USAGE);
  const report = checkSpec({ checkFile, module });

  console.log(parameters.includes("--json") ? JSON.stringify(report, null, 2) : reportText(report).join("\n"));

  return report.toSettle === 0 ? 0 : 1;
}

function links(parameters: string[]): number {
  const files = parameters.filter((parameter) => !parameter.startsWith("--"));

  enforce(files.length > 0, USAGE);
  if (parameters.includes("--fix")) {
    files.forEach((file) => writeFileSync(file, stampedModel(file)));
  }
  const report = linkSpecs(files);

  if (parameters.includes("--json")) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    for (const { statement, spec, model } of report.links) {
      console.log(`${statement}  ${spec.file}:${spec.line}  ${model.file}:${model.line}  ${[...model.rules, ...model.operators].join(" ")}`);
    }
    for (const { file, line, rule, message } of report.problems) {
      console.log(`${file}:${line}  ${rule}  ${message}`);
    }
    const examples = statedByExampleOnly(report.links);

    if (examples.length > 0) {
      console.log(`${examples.length} statements stated by an example alone, which no other spec can break: ${examples.join(" ")}`);
    }
    for (const { file, statements } of report.unclaimed ?? []) {
      console.log(`${file}  ${statements} statements in sections no model given claims`);
    }
    console.log(report.problems.length === 0 ? `${report.links.length} statements linked` : `${report.problems.length} to fix`);
  }

  return report.problems.length === 0 ? 0 : 1;
}

function kernel(): number {
  console.log(KERNEL_FOLDER);

  return 0;
}

function version(): number {
  const manifest = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as { version: string };

  console.log(manifest.version);

  return 0;
}

const COMMANDS: Record<string, (parameters: string[]) => number> = { lint, story, check, links, kernel, version };
const [command = "", ...parameters] = process.argv.slice(2);

enforce(COMMANDS[command], USAGE);
process.exitCode = COMMANDS[command](parameters);
