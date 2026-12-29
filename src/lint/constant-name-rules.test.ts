import { describe, expect, it } from "vitest";
import { constantNameFindings } from "./constant-name-rules.js";
import { parseMaude } from "./parse-maude.js";

const inModule = (...body: string[]): string => ["fmod NAMES is", ...body.map((line) => `  ${line}`), "endfm", ""].join("\n");

const named = (...bodies: string[][]) =>
  constantNameFindings(bodies.map((body, index) => parseMaude(`file${index}.maude`, inModule(...body))));

const finding = (line: number, message: string) => ({ file: "file0.maude", line, rule: "constant-name", message });

describe("constant-name", () => {
  it("reports success of sort Outcome as Outcome.success", () => {
    expect(named(["op success : -> Outcome [ctor] ."])).toEqual([finding(2, "success: a constant of sort Outcome is named Outcome.success")]);
  });

  it("reports nothing for Outcome.success of sort Outcome", () => {
    expect(named(["op Outcome.success : -> Outcome [ctor] ."])).toEqual([]);
  });

  it("reports Outcome.success of sort RunState as RunState.success", () => {
    expect(named(["op Outcome.success : -> RunState [ctor] ."])).toEqual([
      finding(2, "Outcome.success: a constant of sort RunState is named RunState.success"),
    ]);
  });

  it("reports nothing for none named in an id attribute", () => {
    expect(named(["op none : -> Bag [ctor] .", "op _ _ : Bag Bag -> Bag [ctor assoc comm id: none] ."])).toEqual([]);
  });

  it("reports nothing for an identity element named in another source", () => {
    expect(named(["op none : -> Bag [ctor] ."], ["op _ _ : Bag Bag -> Bag [ctor assoc comm id: none] ."])).toEqual([]);
  });

  it("reports nothing for a constant that is not a constructor", () => {
    expect(named(["op limit : -> Nat ."])).toEqual([]);
  });

  it("reports Pause.held that takes an argument as carrying a dot without being a constant", () => {
    expect(named(["op Pause.held : Repo -> Pause [ctor] ."])).toEqual([
      finding(2, "Pause.held: only a constructor constant carries its sort and a dot in its name"),
    ]);
  });

  it("reports a dotted constant that is not a constructor", () => {
    expect(named(["op Nat.limit : -> Nat ."])).toEqual([finding(2, "Nat.limit: only a constructor constant carries its sort and a dot in its name")]);
  });

  it("reports queued and running of sort RunState one finding each", () => {
    expect(named(["ops queued running : -> RunState [ctor] ."])).toEqual([
      finding(2, "queued: a constant of sort RunState is named RunState.queued"),
      finding(2, "running: a constant of sort RunState is named RunState.running"),
    ]);
  });

  it("reports Outcome.Success with a capital value as Outcome.Success", () => {
    expect(named(["op Outcome.Success : -> Outcome [ctor] ."])).toEqual([
      finding(2, "Outcome.Success: a constant of sort Outcome is named Outcome.Success"),
    ]);
  });

  it("reports nothing for doorLocked of sort Fact", () => {
    expect(named(["op doorLocked : -> Fact [ctor] ."])).toEqual([]);
  });

  it("reports Fact.doorLocked of sort Fact as a dotted name that is not a constant of another sort", () => {
    expect(named(["op Fact.doorLocked : -> Fact [ctor] ."])).toEqual([
      finding(2, "Fact.doorLocked: only a constructor constant carries its sort and a dot in its name"),
    ]);
  });

  it("reports nothing for a mixfix operator holding a dot and an underscore", () => {
    expect(named(["op _.size : Bag -> Nat ."])).toEqual([]);
  });
});
