import { describe, expect, it } from "vitest";
import { geminiCommand, geminiUsage, isGemini } from "./gemini-agent.js";

describe("isGemini", () => {
  it("is true for gemini-4-argon", () => {
    expect(isGemini("gemini-4-argon")).toBe(true);
  });

  it("is false for claude-sonnet-5-6", () => {
    expect(isGemini("claude-sonnet-5-6")).toBe(false);
  });
});

describe("geminiCommand", () => {
  it("starts gemini-4-argon headless on the deadletter task with edits allowed and the policy file", () => {
    expect(geminiCommand("gemini-4-argon", "deadletter", "/run/.tools/gemini-policy.toml")).toEqual([
      "--skip-trust",
      "-m",
      "gemini-4-argon",
      "-p",
      expect.stringContaining("specs/deadletter/spec.md"),
      "--approval-mode",
      "auto_edit",
      "--policy",
      "/run/.tools/gemini-policy.toml",
      "--output-format",
      "json",
    ]);
  });
});

describe("geminiUsage", () => {
  it("adds 3 and 2 requests to 5 turns and 700 and 300 tokens to 1000 across two models", () => {
    const stdout = JSON.stringify({
      response: "done",
      stats: { models: { "gemini-4-argon": { api: { totalRequests: 3 }, tokens: { total: 700 } }, "gemini-4-hydrogen": { api: { totalRequests: 2 }, tokens: { total: 300 } } } },
    });

    expect(geminiUsage(stdout)).toEqual({ turns: 5, tokens: 1000, costUsd: 0, ended: "success" });
  });

  it("skips warning lines printed before the JSON answer", () => {
    const stdout = `Warning: Basic terminal detected\n${JSON.stringify({ stats: { models: { "gemini-4-carbon": { api: { totalRequests: 1 }, tokens: { total: 7014 } } } } })}`;

    expect(geminiUsage(stdout)).toMatchObject({ turns: 1, tokens: 7014 });
  });

  it("prices 1,000,000 input tokens of which 400,000 cached and 100,000 written on gemini-4-argon at 2.28 dollars", () => {
    const stdout = JSON.stringify({
      stats: { models: { "gemini-4-argon": { api: { totalRequests: 4 }, tokens: { total: 1_100_000, input: 1_000_000, cached: 400_000, candidates: 60_000, thoughts: 40_000 } } } },
    });

    expect(geminiUsage(stdout).costUsd).toBeCloseTo(2.28, 6);
  });

  it("gives no cost for a model that is not on the price list", () => {
    const stdout = JSON.stringify({ stats: { models: { "gemini-9-unknown": { api: { totalRequests: 1 }, tokens: { total: 10, input: 10 } } } } });

    expect(geminiUsage(stdout).costUsd).toBeNull();
  });

  it("reports the first line of an error answer as how the run ended", () => {
    const stdout = JSON.stringify({ error: { message: "quota exceeded\nretry later" } });

    expect(geminiUsage(stdout)).toEqual({ turns: null, tokens: null, costUsd: null, ended: "error: quota exceeded" });
  });

  it("gives nothing for output that is not JSON", () => {
    expect(geminiUsage("killed")).toEqual({ turns: null, tokens: null, costUsd: null, ended: null });
  });
});
