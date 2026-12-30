import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { enforce } from "../../enforce.js";

/** Kept here, apart from the functions of the library, so that the tests of src/ import nothing outside it. */
export const LIBRARY = { checkFile: "examples/tutorials/library-settled/check.maude", module: "LIBRARY-SETTLED-CHECK" };

export interface ReportedTest {
  name: string;
  status: "passed" | "failed" | "skipped" | "pending" | "todo";
  note: string | undefined;
  errors: Array<{ message: string; cause: string | undefined }>;
}

export interface CaseReport {
  name: string;
  errors: string[];
  tests: ReportedTest[];
}

export const countsOf = (tests: ReportedTest[]): Record<"passed" | "failed" | "skipped" | "todo", number> => {
  const count = (wanted: ReportedTest["status"]): number => tests.filter(({ status }) => status === wanted).length;

  return { passed: count("passed"), failed: count("failed"), skipped: count("skipped"), todo: count("todo") };
};

/** Runs the case files in a child Vitest with the given environment and gives back what each one reported, by the name of the case. */
export function runCases(environment: Record<string, string>, only: string[] = []): Map<string, CaseReport> {
  const folder = mkdtempSync(join(tmpdir(), "spec-proof-cases-"));
  const report = join(folder, "report.json");
  const run = spawnSync("npx", ["vitest", "run", "--config", "src/vitest/fixtures/vitest.config.ts", ...only], {
    encoding: "utf8",
    env: { ...process.env, SPEC_PROOF_REQUIRED: "", ...environment, SPEC_PROOF_CASE_REPORT: report },
  });
  const written = existsSync(report) ? readFileSync(report, "utf8") : undefined;

  rmSync(folder, { recursive: true, force: true });
  enforce(written, `The child Vitest wrote no report:\n${run.stdout}\n${run.stderr}`);

  return new Map((JSON.parse(written) as CaseReport[]).map((one) => [one.name, one]));
}
