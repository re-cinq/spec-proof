import { instruction } from "../convert/converter.js";
import type { AgentUsage } from "./gemini-agent.js";

interface CodexEvent {
  type?: string;
  usage?: Record<string, number>;
  error?: { message?: string };
}

export const isCodex = (model: string): boolean => model.startsWith("gpt-");

/** The command line of one fresh Codex converter: writes held to the folder by the sandbox, no network, nothing kept of the session. */
export const codexCommand = (model: string, task: string): string[] => ["exec", "-m", model, "--sandbox", "workspace-write", "--skip-git-repo-check", "--ephemeral", "--json", instruction(task)];

function eventsOf(stdout: string): CodexEvent[] {
  return stdout.split("\n").flatMap((line) => {
    try {
      return line.startsWith("{") ? [JSON.parse(line) as CodexEvent] : [];
    } catch {
      return [];
    }
  });
}

/** Reads what a run used from the events Codex prints: one turn per completed turn, input and output tokens over all of them. Codex reports no price. */
export function codexUsage(stdout: string): AgentUsage {
  const events = eventsOf(stdout);
  const completed = events.filter(({ type }) => type === "turn.completed");
  const failed = events.find(({ type }) => type === "turn.failed");
  const tokens = completed.reduce((sum, { usage }) => sum + (usage?.input_tokens ?? 0) + (usage?.output_tokens ?? 0), 0);

  return {
    turns: events.length === 0 ? null : completed.length,
    tokens: completed.length === 0 ? null : tokens,
    costUsd: null,
    ended: failed ? `error: ${failed.error?.message ?? "unknown"}` : completed.length > 0 ? "success" : null,
  };
}
