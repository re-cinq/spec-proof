import { describe, expect, it } from "vitest";
import { parseMaude } from "../lint/parse-maude.js";
import { includedModules } from "./included-modules.js";

const statements = parseMaude(
  "models.maude",
  [
    "fmod WORDS is",
    "  protecting NAT .",
    "endfm",
    "mod RUNS is",
    "  including WORDS .",
    "endm",
    "mod COSTS is",
    "  extending RUNS + CLOCK .",
    "endm",
    "mod ASIDE is",
    "  including WORDS .",
    "endm",
    "mod CHECK is",
    "  including COSTS * (op tick to tock) .",
    "endm",
  ].join("\n"),
).statements;

describe("includedModules", () => {
  it("gives CHECK itself, COSTS behind a renaming, both RUNS and CLOCK of a sum, and WORDS and NAT behind them, without ASIDE", () => {
    expect([...includedModules(statements, "CHECK")].sort()).toEqual(["CHECK", "CLOCK", "COSTS", "NAT", "RUNS", "WORDS"]);
  });

  it("gives only UNKNOWN for a module no statement declares", () => {
    expect([...includedModules(statements, "UNKNOWN")]).toEqual(["UNKNOWN"]);
  });
});
