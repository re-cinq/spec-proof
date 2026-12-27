import { spawnSync } from "node:child_process";
import { appendFileSync, chmodSync, cpSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { maudeBinary } from "../maude/run-maude.js";
import { assemble } from "./assemble.js";
import type { Pair } from "./corpus.js";
import { GEMINI_POLICY, geminiCommand, geminiUsage, isGemini, type AgentUsage } from "./gemini-agent.js";
import { score, type Score } from "./score.js";

const PACKAGE = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

export interface RunRequest {
  pair: Pair;
  variant: string;
  repetition: number;
  model: string;
  resultsFile: string;
  minutes: number;
}

export interface RunResult extends Score {
  repetition: number;
  model: string;
  folder: string;
  minutes: number;
  turns: number | null;
  tokens: number | null;
  costUsd: number | null;
  agentEnded: string;
}

interface AgentAnswer {
  num_turns?: number;
  total_cost_usd?: number;
  subtype?: string;
  usage?: Record<string, number | object>;
}

const TOOLS = ["Read", "Write", "Edit", "Glob", "Grep", "Bash(spec-proof *)", "Bash(ls *)", "Bash(cat *)"];

/** what would let a converter hand its work to other agents, whose cost and context the run would not see */
const NO_TOOLS = ["Agent", "Workflow", "ScheduleWakeup", "Artifact", "Skill"];

export const instruction = (task: string): string =>
  `Read skills/convert-spec/SKILL.md and follow it to convert specs/${task}/spec.md into specs/${task}/spec.maude and specs/${task}/check.maude. The command spec-proof is on the path. Work only inside this folder.`;

/** The command line of one fresh converter: no personal settings, no other servers, tools limited to files in the folder and the spec-proof command. */
export const agentCommand = (model: string, task: string): string[] => [
  "-p",
  instruction(task),
  "--model",
  model,
  "--output-format",
  "json",
  "--setting-sources",
  "project",
  "--strict-mcp-config",
  "--no-session-persistence",
  "--permission-mode",
  "acceptEdits",
  "--permission-prompts",
  "none",
  "--allowedTools",
  ...TOOLS,
  "--disallowedTools",
  ...NO_TOOLS,
];

const tokensOf = (usage: AgentAnswer["usage"]): number | null =>
  usage ? Object.values(usage).reduce<number>((sum, value) => sum + (typeof value === "number" ? value : 0), 0) : null;

function parsed(stdout: string): AgentAnswer {
  try {
    return JSON.parse(stdout) as AgentAnswer;
  } catch {
    return {};
  }
}

function claudeUsage(stdout: string): AgentUsage {
  const answer = parsed(stdout);

  return { turns: answer.num_turns ?? null, tokens: tokensOf(answer.usage), costUsd: answer.total_cost_usd ?? null, ended: answer.subtype ?? null };
}

/** One conversion by one fresh agent, scored by the tools, appended to the results file as one JSON line. */
export function runConversion({ pair, variant, repetition, model, resultsFile, minutes }: RunRequest): RunResult {
  const folder = mkdtempSync(join(tmpdir(), `spec-proof-run-${pair.name}-${variant}-${repetition}-`));
  const work = assemble(pair, variant, folder);
  const tools = join(folder, ".tools");

  cpSync(join(PACKAGE, "dist"), join(tools, "dist"), { recursive: true, filter: (source) => !source.includes(`${join("dist", "eval")}`) });
  mkdirSync(join(tools, "bin"), { recursive: true });
  writeFileSync(join(tools, "bin", "spec-proof"), `#!/bin/sh\nexec node "${join(tools, "dist", "cli.js")}" "$@"\n`);
  chmodSync(join(tools, "bin", "spec-proof"), 0o755);

  const started = Date.now();
  const policyFile = join(tools, "gemini-policy.toml");
  writeFileSync(policyFile, GEMINI_POLICY);

  const [binary, command] = isGemini(model) ? ["gemini", geminiCommand(model, pair.task, policyFile)] : ["claude", agentCommand(model, pair.task)];
  const agent = spawnSync(binary, command, {
    cwd: folder,
    env: { ...process.env, PATH: `${join(tools, "bin")}:${process.env.PATH ?? ""}`, MAUDE: maudeBinary(), PWD: folder },
    encoding: "utf8",
    timeout: minutes * 60_000,
    maxBuffer: 1 << 28,
  });
  const usage = isGemini(model) ? geminiUsage(agent.stdout ?? "") : claudeUsage(agent.stdout ?? "");
  const result: RunResult = {
    ...score(pair, variant, work),
    repetition,
    model,
    folder,
    minutes: Math.round((Date.now() - started) / 6000) / 10,
    turns: usage.turns,
    tokens: usage.tokens,
    costUsd: usage.costUsd,
    agentEnded: agent.signal === "SIGTERM" ? "out of time" : (usage.ended ?? `exit ${agent.status}`),
  };

  appendFileSync(resultsFile, `${JSON.stringify(result)}\n`);

  return result;
}
