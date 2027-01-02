#!/usr/bin/env node
import { inputsOf, stepsOf } from "./behavior/steps-of.js";
import { stepsText } from "./behavior/steps-text.js";
import { testFileText } from "./behavior/test-file.js";
import { checkSpec } from "./check/check-spec.js";
import { reportText } from "./check/report-text.js";
import { existsSync, mkdirSync, readFileSync, readSync, writeFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { instruction, layOutWorkspace } from "./convert/converter.js";
import { fixAdvice } from "./convert/fix-advice.js";
import { enforce } from "./enforce.js";
import { initProject } from "./imports/init-project.js";
import { agreeModels } from "./links/agree-models.js";
import { linksText } from "./links/report-links.js";
import { fixModels } from "./links/fix-links.js";
import { checkIndex, indexFile, writeIndex } from "./index/index-folder.js";
import { fixIndexes } from "./index/index-lint.js";
import { unmodelledSpecs } from "./index/unmodelled-specs.js";
import { linkSpecs } from "./links/link-spec.js";
import { lintFiles } from "./lint/lint.js";
import type { Finding } from "./lint/parse-maude.js";
import { mutantsJson, mutantsText } from "./mutants/mutants-text.js";
import { runMutants } from "./mutants/run-mutants.js";
import { KERNEL_FOLDER } from "./maude/run-maude.js";
import { replayedJson, replayedText } from "./replayed/replayed-text.js";
import { runReplayed } from "./replayed/run-replayed.js";
import { tellStory } from "./story/tell-story.js";
import { commonWords } from "./vocabulary/common-words.js";

const USAGE = `usage:
  spec-proof init [<package>...]
  spec-proof lint [--fix] [--load <check.maude>] [--subjects <subjects.json>] <file.maude>...
  spec-proof check [--json] <check.maude> <CHECK-MODULE>
  spec-proof links [--fix] [--agree] [--json] [--since <git-ref>] <spec.maude>...
  spec-proof story <check.maude> <CHECK-MODULE> <start> <statement>
  spec-proof steps <check.maude> <CHECK-MODULE> [--json]
  spec-proof test-file <check.maude> <CHECK-MODULE> [--out <file>]
  spec-proof mutants [--json] [--only <file.maude>] [--limit <n>] <check.maude> <CHECK-MODULE> -- <test command...>
  spec-proof replayed [--json] <model.maude>... -- <test command...>
  spec-proof vocabulary [--min <n>] <model.maude>...
  spec-proof index [--check] <folder>
  spec-proof workspace <folder>
  spec-proof prompt <spec>
  spec-proof kernel
  spec-proof version`;

function optionValue(parameters: string[], flag: string): string | undefined {
  const at = parameters.indexOf(flag);
  const value = at < 0 ? undefined : parameters[at + 1];

  enforce(at < 0 || (value !== undefined && !value.startsWith("--")), USAGE);

  return value;
}

const withoutOptions = (parameters: string[], flags: string[]): string[] =>
  parameters.filter((parameter, index) => !flags.includes(parameter) && !flags.includes(parameters[index - 1] ?? ""));

const findingText = ({ file, line, rule, message }: Finding): string => `${file}:${line}  ${rule}  ${message}`;

function lint(parameters: string[]): number {
  const entry = optionValue(parameters, "--load");
  const subjects = optionValue(parameters, "--subjects");
  const files = withoutOptions(parameters, ["--load", "--subjects"]).filter((file) => file !== "--fix");
  const missing = [...files, ...(entry ? [entry] : []), ...(subjects ? [subjects] : [])].filter((file) => !existsSync(file));

  enforce(missing.length === 0, `no such file: ${missing.join(", ")}`);
  if (parameters.includes("--fix")) {
    fixIndexes(files).forEach((index) => console.log(`${index}  rewritten`));
  }
  const findings = lintFiles(files, entry, subjects);
  const typed = parameters.filter((parameter) => parameter !== "--fix").join(" ");

  findings.forEach((found) => console.log(findingText(found)));
  console.log(findings.length === 0 ? `${files.length} files, nothing to fix` : `${findings.length} to fix`);
  fixAdvice({
    command: `spec-proof lint ${typed}`,
    fixCommand: `spec-proof lint --fix ${typed}`,
    total: findings.length,
    settledByFix: parameters.includes("--fix") ? 0 : findings.filter(({ rule }) => rule === "stale-index").length,
    section: "What the linter insists on",
  }).forEach((line) => console.log(line));

  return findings.length === 0 ? 0 : 1;
}

function vocabulary(parameters: string[]): number {
  const least = optionValue(parameters, "--min");
  const files = withoutOptions(parameters, ["--min"]);

  enforce(files.length > 0 && (least === undefined || /^[1-9]\d*$/.test(least)), USAGE);
  console.log(JSON.stringify(commonWords(files, Number(least ?? 3)), null, 2));

  return 0;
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

function steps(parameters: string[]): number {
  const [checkFile, module] = parameters.filter((parameter) => parameter !== "--json");

  enforce(checkFile && module, USAGE);
  const model = stepsOf({ checkFile, module });

  console.log(parameters.includes("--json") ? JSON.stringify(model, null, 2) : stepsText(model).join("\n"));

  return 0;
}

function testFile(parameters: string[]): number {
  const out = optionValue(parameters, "--out");
  const [checkFile, module] = withoutOptions(parameters, ["--out"]);

  enforce(checkFile && module, USAGE);
  enforce(out === undefined || !existsSync(out), `${out} already exists, and test-file does not overwrite a file: remove it or give another --out.`);
  const model = stepsOf({ checkFile, module });
  const listable = model.operators.filter(({ domain }) => domain.every((sort) => inputsOf({ checkFile, module }, sort).length > 0));
  const text = testFileText(model, relative(out === undefined ? "." : dirname(out), resolve(checkFile)), listable);

  if (out === undefined) {
    console.log(text);

    return 0;
  }
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, `${text}\n`);

  return 0;
}

/** Our own parameters, and the test command that follows -- */
function aroundSeparator(parameters: string[]): [string[], string[]] {
  const separator = parameters.indexOf("--");

  return separator < 0 ? [parameters, []] : [parameters.slice(0, separator), parameters.slice(separator + 1)];
}

function mutants(parameters: string[]): number {
  const [ours, command] = aroundSeparator(parameters);
  const [only, limit] = [optionValue(ours, "--only"), optionValue(ours, "--limit")];
  const [checkFile, module] = withoutOptions(ours, ["--only", "--limit"]).filter((parameter) => parameter !== "--json");

  enforce(checkFile && module && command.length > 0 && (limit === undefined || /^[1-9]\d*$/.test(limit)), USAGE);
  const report = runMutants({
    checkFile,
    module,
    command,
    ...(only === undefined ? {} : { only }),
    ...(limit === undefined ? {} : { limit: Number(limit) }),
    progress: (line) => console.error(line),
  });

  console.log(ours.includes("--json") ? mutantsJson(report, process.cwd()) : mutantsText(report, process.cwd()).join("\n"));

  return report.counts.survived === 0 ? 0 : 1;
}

function replayed(parameters: string[]): number {
  const [ours, command] = aroundSeparator(parameters);
  const files = ours.filter((parameter) => parameter !== "--json");

  enforce(files.length > 0 && command.length > 0, USAGE);
  const report = runReplayed({ files, command });

  console.log(ours.includes("--json") ? replayedJson(report, process.cwd()) : replayedText(report, process.cwd()).join("\n"));

  return report.unexplained.length + report.unexplainedFacts.length === 0 ? 0 : 1;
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

  if (parameters.includes("--json")) {
    console.log(JSON.stringify(report, null, 2));

    return report.problems.length === 0 ? 0 : 1;
  }
  const typed = parameters.filter((parameter) => !["--fix", "--agree"].includes(parameter)).join(" ");
  const advice = fixAdvice({
    command: `spec-proof links --fix ${typed}`,
    fixCommand: `spec-proof links --fix ${typed}`,
    total: report.problems.length,
    settledByFix: parameters.includes("--fix") ? 0 : report.problems.filter(({ rule, fixable }) => fixable || rule === "unstamped-tag" || rule === "outdated-hash").length,
    section: "Tags: the link to the spec",
  });

  console.log([...linksText(report), ...advice].join("\n"));

  return report.problems.length === 0 ? 0 : 1;
}

function index(parameters: string[]): number {
  const [folder] = parameters.filter((parameter) => parameter !== "--check");

  enforce(folder && existsSync(folder), USAGE);
  if (!parameters.includes("--check")) {
    console.log(`${indexFile(folder)} loads ${writeIndex(folder)} models`);

    return 0;
  }
  const findings = [...checkIndex(folder), ...unmodelledSpecs(folder)];

  findings.forEach((found) => console.log(findingText(found)));

  return findings.length === 0 ? 0 : 1;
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

/** One line typed by the person at the terminal; nobody is asked when there is no terminal. */
function askedImports(candidates: string[]): string[] {
  if (!process.stdin.isTTY) {
    return [];
  }
  const typed = Buffer.alloc(4096);

  console.log("Which packages does this project import models from?");
  candidates.forEach((candidate) => console.log(`  ${candidate}`));
  process.stdout.write("Their names, separated by spaces (none: press Enter): ");

  return typed.toString("utf8", 0, readSync(0, typed, 0, typed.length, null)).split(/[\s,]+/).filter(Boolean);
}

function init(packages: string[]): number {
  const { config, fetched } = initProject(process.cwd(), packages, askedImports);

  fetched.forEach(({ name, ref, commit }) => console.log(`${name}  ${ref}  ${commit.slice(0, 7)}`));
  console.log(`${fetched.length} imported under ${config.specs}/imports`);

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

const COMMANDS: Record<string, (parameters: string[]) => number> = { init, lint, vocabulary, story, steps, "test-file": testFile, mutants, replayed, check, links, index, workspace, prompt, kernel, version };
const [command = "", ...parameters] = process.argv.slice(2);

try {
  enforce(COMMANDS[command], USAGE);
  process.exitCode = COMMANDS[command](parameters);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 2;
}
