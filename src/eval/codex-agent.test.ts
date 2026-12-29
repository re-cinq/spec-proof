import { describe, expect, it } from "vitest";
import { codexCommand, codexUsage, isCodex } from "./codex-agent.js";

describe("isCodex", () => {
  it("is true for gpt-6.1-sol", () => {
    expect(isCodex("gpt-6.1-sol")).toBe(true);
  });

  it("is false for gemini-4-argon", () => {
    expect(isCodex("gemini-4-argon")).toBe(false);
  });
});

describe("codexCommand", () => {
  it("starts gpt-6.1-sol on the deadletter task with writes held to the folder and nothing kept", () => {
    expect(codexCommand("gpt-6.1-sol", "deadletter")).toEqual(["exec", "-m", "gpt-6.1-sol", "--sandbox", "workspace-write", "--skip-git-repo-check", "--ephemeral", "--json", expect.stringContaining("specs/deadletter/spec.md")]);
  });
});

describe("codexUsage", () => {
  it("counts 1 turn and 22681 tokens from a turn of 22676 in and 5 out", () => {
    const stdout = [
      "Reading additional input from stdin...",
      '{"type":"thread.started","thread_id":"t"}',
      '{"type":"turn.started"}',
      '{"type":"item.completed","item":{"id":"item_0","type":"agent_message","text":"ok"}}',
      '{"type":"turn.completed","usage":{"input_tokens":22676,"cached_input_tokens":7296,"output_tokens":5,"reasoning_output_tokens":0}}',
    ].join("\n");

    expect(codexUsage(stdout, "gpt-no-price")).toEqual({ turns: 1, tokens: 22681, costUsd: null, ended: "success" });
  });

  it("prices 15380 fresh, 7296 cached and 5 written tokens of gpt-6.1-sol at 0.0315396 dollars", () => {
    const stdout = '{"type":"turn.completed","usage":{"input_tokens":22676,"cached_input_tokens":7296,"output_tokens":5,"reasoning_output_tokens":0}}';

    expect(codexUsage(stdout, "gpt-6.1-sol").costUsd).toBeCloseTo(0.0315396, 9);
  });

  it("ends with the error of a failed turn, model not supported", () => {
    const stdout = ['{"type":"turn.started"}', '{"type":"turn.failed","error":{"message":"model not supported"}}'].join("\n");

    expect(codexUsage(stdout, "gpt-6.1-sol")).toEqual({ turns: 0, tokens: null, costUsd: null, ended: "error: model not supported" });
  });

  it("knows nothing of a run that printed no event", () => {
    expect(codexUsage("", "gpt-6.1-sol")).toEqual({ turns: null, tokens: null, costUsd: null, ended: null });
  });
});
