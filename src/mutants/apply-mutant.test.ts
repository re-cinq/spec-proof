import { describe, expect, it } from "vitest";
import { applyMutant } from "./apply-mutant.js";

const mutant = (line: number, original: string, mutated: string) => ({ kind: "guard-dropped" as const, file: "model.maude", line, original, mutated });

describe("applyMutant", () => {
  it("replaces a statement written over two lines with the mutated text on its first line", () => {
    const source = "mod M is\n  crl [a] : { x }\n    => { y } if p .\n  rl [b] : { y } => { z } .\nendm";

    expect(applyMutant(source, mutant(2, "crl [a] : { x } => { y } if p .", "rl [a] : { x } => { y } ."))).toEqual("mod M is\nrl [a] : { x } => { y } .\n  rl [b] : { y } => { z } .\nendm");
  });

  it("deletes the statement when the mutated text is empty", () => {
    expect(applyMutant("mod M is\n  rl [a] : { x } => { y } .\nendm", mutant(2, "rl [a] : { x } => { y } .", ""))).toEqual("mod M is\nendm");
  });

  it("refuses a line that does not hold the statement", () => {
    expect(() => applyMutant("mod M is\nendm", mutant(2, "rl [a] : { x } => { y } .", ""))).toThrow(new Error("model.maude:2 does not hold the statement rl [a] : { x } => { y } ."));
  });
});
