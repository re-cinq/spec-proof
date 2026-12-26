import { describe, expect, it } from "vitest";
import type { RunResult } from "./run.js";
import { agentCommand } from "./run.js";
import { summary } from "./summary.js";

const run = (changes: Partial<RunResult>): RunResult => ({
  pair: "queue",
  variant: "original",
  valid: true,
  notEmpty: true,
  found: null,
  falseAlarms: [],
  findings: [],
  statements: 10,
  skipped: 1,
  states: 40,
  problems: [],
  repetition: 1,
  model: "sonnet",
  folder: "/tmp/run",
  minutes: 4,
  turns: 30,
  tokens: 200_000,
  costUsd: null,
  agentEnded: "success",
  ...changes,
});

const breaks = { verdict: "breaks" as const, subject: "jobs:J3", hashes: ["aaaaaaaa"] };

describe("summary", () => {
  const lines = summary([
    run({}),
    run({ repetition: 2, falseAlarms: [breaks], findings: [breaks], tokens: 300_000, minutes: 9 }),
    run({ variant: "retry-head", found: true, findings: [breaks] }),
    run({ variant: "retry-head", repetition: 2, found: false, valid: false, notEmpty: false, problems: ["lint: spec.maude:4 indent"] }),
  ]);

  it("reports 3 of 4 runs valid, 1 of 2 mutants found and 0.50 false alarms per original run", () => {
    expect(lines.slice(2, 6)).toEqual([
      "| Valid | 75% (3 of 4) |",
      "| Not empty | 100% (3 of 3) |",
      "| Found | 50% (1 of 2) |",
      "| False alarms per original run | 0.50 |",
    ]);
  });

  it("calls neither variant stable when its two runs disagree on a verdict", () => {
    expect(lines[6]).toBe("| Stable | 0% (0 of 2) |");
  });

  it("gives 300000 tokens and 9 minutes as the worst run", () => {
    expect(lines.slice(7, 9)).toEqual([
      "| Tokens per run, median and worst | 200000, 300000 |",
      "| Minutes per run, median and worst | 4, 9 |",
    ]);
  });

  it("lists the invalid retry-head run with its lint problem", () => {
    expect(lines.at(-1)).toBe("| queue/retry-head #2 | no | no | no |  | lint: spec.maude:4 indent |");
  });
});

describe("agentCommand", () => {
  it("starts the converter without personal settings or other servers, limited to file tools and spec-proof", () => {
    expect(agentCommand("sonnet", "deadletter")).toEqual(
      expect.arrayContaining(["--setting-sources", "project", "--strict-mcp-config", "--permission-prompts", "none", "Bash(spec-proof *)"]),
    );
  });
});
