import { describe, expect, it } from "vitest";
import { resultOf, ruleLabelsOnArcs } from "./run-maude.js";

const library = () => ruleLabelsOnArcs("examples/library/check.maude", "LIBRARY-CHECK", "library");

describe("ruleLabelsOnArcs", () => {
  it("finds the label member-borrows on an arc of the library graph", () => {
    expect(library()).toContain("member-borrows");
  });

  it("finds the label member-reserves of a conditional rule on an arc of the library graph", () => {
    expect(library()).toContain("member-reserves");
  });

  it("leaves out door-locks, a rule that never fires in the door graph, and keeps door-opens", () => {
    const labels = ruleLabelsOnArcs("src/check/fixtures/door.maude", "DOOR-CHECK", "shut");

    expect([labels.has("door-opens"), labels.has("door-locks")]).toEqual([true, false]);
  });

  it("finds switch-pressed and timer-fires, two rules that share the one arc of the lamp graph", () => {
    expect([...ruleLabelsOnArcs("src/check/fixtures/lamp.maude", "LAMP-CHECK", "dark")].sort()).toEqual(["switch-pressed", "timer-fires"]);
  });
});

describe("resultOf", () => {
  it("gives the term after the result line when the echoed command holds the words gap_result from", () => {
    const answer = 'reduce in SHOP-CHECK : conflict("two values", "read gap_result from", "pages", "a:A1", "a:A2") .\nrewrites: 1 in 0ms cpu\nresult Conflict: conflict("two values", "read gap_result from", "pages", "a:A1", "a:A2")';

    expect(resultOf(answer)).toEqual('conflict("two values", "read gap_result from", "pages", "a:A1", "a:A2")');
  });

  it("gives the empty string for an answer with no result line", () => {
    expect(resultOf("Warning: no parse")).toEqual("");
  });
});
