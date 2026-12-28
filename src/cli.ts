#!/usr/bin/env node
import { checkSpec } from "./check/check-spec.js";
import { reportText } from "./check/report-text.js";
import { existsSync, readFileSync } from "node:fs";
import { instruction, layOutWorkspace } from "./convert/converter.js";
import { enforce } from "./enforce.js";
import { agreeModels } from "./links/agree-models.js";
import { linksText } from "./links/report-links.js";
import { fixModels } from "./links/fix-links.js";
import { linkSpecs } from "./links/link-spec.js";
import { lintFiles } from "./lint/lint.js";
import { KERNEL_FOLDER } from "./maude/run-maude.js";
import { tellStory } from "./story/tell-story.js";

const USAGE = `usage:
  spec-proof lint [--load <check.maude>] <file.maude>...
  spec-proof check [--json] <check.maude> <CHECK-MODULE>
  spec-proof links [--fix] [--agree] [--json] [--since <git-ref>] <spec.maude>...
  spec-proof story <check.maude> <CHECK-MODULE> <start> <statement>
  spec-proof workspace <folder>
  spec-proof prompt <spec>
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
  const sinceAt = parameters.indexOf("--since");
  const since = sinceAt < 0 ? undefined : parameters[sinceAt + 1];
  const files = parameters.filter((parameter, index) => !parameter.startsWith("--") && (sinceAt < 0 || index !== sinceAt + 1));

  enforce(sinceAt < 0 || (since !== undefined && !since.startsWith("--")), USAGE);
  enforce(files.length > 0, USAGE);
  const options = since === undefined ? {} : { since };

  if (parameters.includes("--fix")) {
    fixModels(files, options);
  }
  if (parameters.includes("--agree")) {
    agreeModels(files);
  }
  const report = linkSpecs(files, options);

  console.log(parameters.includes("--json") ? JSON.stringify(report, null, 2) : linksText(report).join("\n"));

  return report.problems.length === 0 ? 0 : 1;
}

function workspace(parameters: string[]): number {
  const [folder] = parameters;

  enforce(folder, USAGE);
  layOutWorkspace(folder).forEach((path) => console.log(path));

  return 0;
}

function prompt(parameters: string[]): number {
  const [spec] = parameters;

  enforce(spec, USAGE);
  console.log(instruction(spec));

  return 0;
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

const COMMANDS: Record<string, (parameters: string[]) => number> = { lint, story, check, links, workspace, prompt, kernel, version };
const [command = "", ...parameters] = process.argv.slice(2);

try {
  enforce(COMMANDS[command], USAGE);
  process.exitCode = COMMANDS[command](parameters);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 2;
}
