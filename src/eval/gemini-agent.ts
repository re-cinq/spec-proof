import { instruction } from "../convert/converter.js";

interface GeminiModelStats {
  api?: { totalRequests?: number };
  tokens?: { total?: number; input?: number; cached?: number; candidates?: number; thoughts?: number };
}

interface Price {
  input: number;
  output: number;
  cacheRead: number;
}

/** US dollars per million tokens. The Gemini CLI reports no price, so a run's cost is worked out from its tokens. */
const PRICES: Record<string, Price> = {
  "gemini-4-hydrogen": { input: 1.5, output: 7.5, cacheRead: 0.15 },
  "gemini-4-argon": { input: 2, output: 10, cacheRead: 0.2 },
  "gemini-4-carbon": { input: 4, output: 20, cacheRead: 0.4 },
};

function costOf(model: string, { tokens }: GeminiModelStats): number | null {
  const price = PRICES[model];

  if (!price || !tokens) {
    return null;
  }
  const cached = tokens.cached ?? 0;
  const fresh = Math.max((tokens.input ?? 0) - cached, 0);
  const written = (tokens.candidates ?? 0) + (tokens.thoughts ?? 0);

  return (fresh * price.input + cached * price.cacheRead + written * price.output) / 1_000_000;
}

interface GeminiAnswer {
  error?: { message?: string };
  stats?: { models?: Record<string, GeminiModelStats> };
}

export interface AgentUsage {
  turns: number | null;
  tokens: number | null;
  costUsd: number | null;
  ended: string | null;
}

export const isGemini = (model: string): boolean => model.startsWith("gemini-");

/** What a Gemini converter may do: files in the folder, and of the shell only spec-proof, ls and cat. No web, no other agents, no skills of the machine. */
export const GEMINI_POLICY = `[[rule]]
toolName = "run_shell_command"
commandPrefix = ["spec-proof", "ls", "cat"]
decision = "allow"
priority = 500

[[rule]]
toolName = "run_shell_command"
decision = "deny"
priority = 400
denyMessage = "Only spec-proof, ls and cat may be run."

[[rule]]
toolName = ["invoke_agent", "activate_skill", "web_fetch", "google_web_search"]
decision = "deny"
priority = 500
`;

/** The command line of one fresh Gemini converter, held to the same folder and the same commands as a Claude one. */
export const geminiCommand = (model: string, task: string, policyFile: string): string[] => [
  "--skip-trust",
  "-m",
  model,
  "-p",
  instruction(task),
  "--approval-mode",
  "auto_edit",
  "--policy",
  policyFile,
  "--output-format",
  "json",
];

function answerOf(stdout: string): GeminiAnswer | null {
  const start = stdout.indexOf("{");

  try {
    return JSON.parse(stdout.slice(Math.max(start, 0))) as GeminiAnswer;
  } catch {
    return null;
  }
}

/** Reads what a run used from the Gemini CLI's JSON answer: one turn per request to a model, tokens over every model it called, and the cost those tokens have on the price list. */
export function geminiUsage(stdout: string): AgentUsage {
  const answer = answerOf(stdout);
  const named = Object.entries(answer?.stats?.models ?? {});
  const models = named.map(([, stats]) => stats);
  const costs = named.map(([model, stats]) => costOf(model, stats));
  const total = (read: (each: GeminiModelStats) => number | undefined): number | null =>
    models.length === 0 ? null : models.reduce((sum, each) => sum + (read(each) ?? 0), 0);

  return {
    turns: total((each) => each.api?.totalRequests),
    tokens: total((each) => each.tokens?.total),
    costUsd: costs.length === 0 || costs.includes(null) ? null : costs.reduce<number>((sum, each) => sum + (each ?? 0), 0),
    ended: answer === null ? null : answer.error ? `error: ${answer.error.message?.split("\n")[0] ?? "unknown"}` : "success",
  };
}
