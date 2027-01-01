import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { enforce } from "../enforce.js";
import { linkSpecs } from "../links/link-spec.js";
import { rulesOf } from "../lint/declarations.js";
import { parseMaude } from "../lint/parse-maude.js";
import { runTestCommand } from "../test-command.js";
import type { ReplayRecord } from "./replay-record.js";
import { replayedReport, type GivenRule, type ReplayedReport } from "./replayed-report.js";

export interface ReplayedRun {
  /** the model files whose rules have to be replayed */
  files: string[];
  /** the test command and its arguments, run with no shell */
  command: string[];
}

function givenRules(files: string[]): GivenRule[] {
  const { links } = linkSpecs(files);

  return files.flatMap((file) =>
    rulesOf(parseMaude(file, readFileSync(file, "utf8")).statements).flatMap(({ statement, label }) => {
      if (label === null) {
        return [];
      }
      const statements = links.filter(({ model }) => model.file === file && model.rules.includes(label)).map((link) => link.statement);

      return [{ label, file, line: statement.line, statements }];
    }),
  );
}

function recordsOfTests(command: string[]): ReplayRecord[] {
  const folder = mkdtempSync(join(tmpdir(), "spec-proof-records-"));

  try {
    const { passed, output } = runTestCommand(command, { ...process.env, SPEC_PROOF_REPLAYED_TO: folder, SPEC_PROOF_REQUIRED: "1" });

    enforce(passed, `The tests fail, so what they replay means nothing yet:\n${output}`);

    return readdirSync(folder).map((file) => JSON.parse(readFileSync(join(folder, file), "utf8")) as ReplayRecord);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

/** Runs all tests once and holds what they replay against the rules of the given models. */
export function runReplayed({ files, command }: ReplayedRun): ReplayedReport {
  const missing = files.filter((file) => !existsSync(file));

  enforce(missing.length === 0, `no such file: ${missing.join(", ")}`);
  const rules = givenRules(files);

  enforce(rules.length > 0, "The models given have no rules.");
  const records = recordsOfTests(command);

  enforce(records.length > 0, "The test command ran no testModel that tests rules.");

  return replayedReport(rules, records);
}
