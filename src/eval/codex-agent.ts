import { instruction } from "../convert/converter.js";
import type { AgentUsage } from "./gemini-agent.js";
import { costOfTokens, type Price } from "./price.js";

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

/** OpenAI's standard prices for requests of up to 272,000 input tokens. A longer request costs more, and Codex does not say which were. */
const PRICES: Record<string, Price> = {
  "gpt-6.3-astra": { input: 8, output: 40, cacheRead: 0.4 },
  "gpt-6.2-astra": { input: 8, output: 40, cacheRead: 0.4 },
  "gpt-6.2-sol": { input: 2, output: 10, cacheRead: 0.1 },
  "gpt-6.1-sol": { input: 2, output: 10, cacheRead: 0.1 },
  "gpt-6.1-terra": { input: 1, output: 5, cacheRead: 0.05 },
  "gpt-6-astra": { input: 10, output: 50, cacheRead: 1 },
  "gpt-6-sol": { input: 2, output: 10, cacheRead: 0.2 },
  "gpt-6-luna": { input: 0.1, output: 0.5, cacheRead: 0.01 },
};

const costOfTurn = (price: Price, usage: Record<string, number> = {}): number => {
  const cached = usage.cached_input_tokens ?? 0;

  return costOfTokens(price, { fresh: Math.max((usage.input_tokens ?? 0) - cached, 0), cached, written: usage.output_tokens ?? 0 });
};

/** Reads what a run used from the events Codex prints: one turn per completed turn, input and output tokens over all of them. Codex reports no price, so the cost is worked out from the tokens. */
export function codexUsage(stdout: string, model: string): AgentUsage {
  const events = eventsOf(stdout);
  const completed = events.filter(({ type }) => type === "turn.completed");
  const failed = events.find(({ type }) => type === "turn.failed");
  const tokens = completed.reduce((sum, { usage }) => sum + (usage?.input_tokens ?? 0) + (usage?.output_tokens ?? 0), 0);
  const price = PRICES[model];

  return {
    turns: events.length === 0 ? null : completed.length,
    tokens: completed.length === 0 ? null : tokens,
    costUsd: price && completed.length > 0 ? completed.reduce((sum, { usage }) => sum + costOfTurn(price, usage), 0) : null,
    ended: failed ? `error: ${failed.error?.message ?? "unknown"}` : completed.length > 0 ? "success" : null,
  };
}
