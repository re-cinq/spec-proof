import { writeFileSync } from "node:fs";
import { basename } from "node:path";
import type { Reporter, TestModule } from "vitest/node";
import { enforce } from "../../enforce.js";
import type { CaseReport, ReportedTest } from "./run-cases.js";

const reported = (test: ReturnType<TestModule["children"]["allTests"]> extends Iterable<infer Case> ? Case : never): ReportedTest => {
  const result = test.result();

  return {
    name: test.fullName,
    status: test.options.mode === "todo" ? "todo" : result.state,
    note: result.state === "skipped" ? result.note : undefined,
    errors: (result.errors ?? []).map(({ message, cause }) => ({ message, cause: (cause as Error | undefined)?.message })),
  };
};

/** Writes what every case file reported, with the cause and the skip note that Vitest's JSON reporter leaves out. */
export default class CaseReporter implements Reporter {
  onTestRunEnd(modules: ReadonlyArray<TestModule>): void {
    const reports: CaseReport[] = modules.map((module) => ({
      name: basename(module.moduleId, ".case.ts"),
      errors: module.errors().map(({ message }) => message),
      tests: [...module.children.allTests()].map(reported),
    }));
    const target = process.env.SPEC_PROOF_CASE_REPORT;

    enforce(target, "SPEC_PROOF_CASE_REPORT names no file to write the report to");
    writeFileSync(target, JSON.stringify(reports));
  }
}
