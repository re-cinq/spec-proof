#!/usr/bin/env node
import { checkSpec } from "./check/check-spec.js";
import { reportText } from "./check/report-text.js";
import { enforce } from "./enforce.js";
import { lintFiles } from "./lint/lint.js";
import { tellStory } from "./story/tell-story.js";

const USAGE = `usage:
  spec-proof lint [--load <check.maude>] <file.maude>...
  spec-proof check [--json] <check.maude> <CHECK-MODULE>
  spec-proof story <check.maude> <CHECK-MODULE> <start> <statement>`;

function lint(parameters: string[]): number {
  const loadAt = parameters.indexOf("--load");
  const entry = loadAt < 0 ? undefined : parameters[loadAt + 1];
  const files = parameters.filter((_, index) => loadAt < 0 || (index !== loadAt && index !== loadAt + 1));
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

const COMMANDS: Record<string, (parameters: string[]) => number> = { lint, story, check };
const [command = "", ...parameters] = process.argv.slice(2);

enforce(COMMANDS[command], USAGE);
process.exit(COMMANDS[command](parameters));
