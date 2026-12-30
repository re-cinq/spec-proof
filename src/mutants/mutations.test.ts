import { describe, expect, it } from "vitest";
import { parseMaude } from "../lint/parse-maude.js";
import { mutantsOf, type Mutant } from "./mutations.js";

const mutantsIn = (text: string): Mutant[] => mutantsOf(parseMaude("model.maude", text).statements);

const mutatedTexts = (text: string, kind: Mutant["kind"]): string[] =>
  mutantsIn(text)
    .filter((mutant) => mutant.kind === kind)
    .map(({ mutated }) => mutated);

const BORROW = "crl [member-borrows] : { member(M) book(onShelf) } => { member(M) book(lentTo(M)) } if M =/= none .";

describe("mutantsOf", () => {
  it("turns crl [member-borrows] with a guard into rl with none", () => {
    expect(mutatedTexts(`mod M is\n  ${BORROW}\nendm`, "guard-dropped")).toEqual(["rl [member-borrows] : { member(M) book(onShelf) } => { member(M) book(lentTo(M)) } ."]);
  });

  it("removes rl [member-returns], leaving an empty text", () => {
    expect(mutantsIn("mod M is\n  rl [member-returns] : { a } => { b } .\nendm")).toEqual([
      { kind: "rule-removed", file: "model.maude", line: 2, original: "rl [member-returns] : { a } => { b } .", mutated: "" },
    ]);
  });

  it("swaps the branches of if A then X else Y fi in an equation", () => {
    expect(mutatedTexts("fmod M is\n  eq shade(S) = if S == on then warm else cold fi .\nendfm", "branches-swapped")).toEqual(["eq shade(S) = if S == on then cold else warm fi ."]);
  });

  it("swaps the outer branches of an if with another if in its then part, and then the inner ones", () => {
    expect(mutatedTexts("fmod M is\n  eq f(X) = if a then if b then 1 else 2 fi else 3 fi .\nendfm", "branches-swapped")).toEqual([
      "eq f(X) = if a then 3 else if b then 1 else 2 fi fi .",
      "eq f(X) = if a then if b then 2 else 1 fi else 3 fi .",
    ]);
  });

  it("swaps an if held inside parentheses and followed by a condition", () => {
    expect(mutatedTexts("fmod M is\n  ceq f(X) = g(if a then 1 else 2 fi) if X > 0 .\nendfm", "branches-swapped")).toEqual(["ceq f(X) = g(if a then 2 else 1 fi) if X > 0 ."]);
  });

  it("leaves the word if inside a string alone", () => {
    expect(mutatedTexts('fmod M is\n  eq f(X) = "if a then b else c fi" .\nendfm', "branches-swapped")).toEqual([]);
  });

  it("negates the condition M =/= none of a crl as not (M =/= none)", () => {
    expect(mutatedTexts(`mod M is\n  ${BORROW}\nendm`, "condition-negated")).toEqual([
      "crl [member-borrows] : { member(M) book(onShelf) } => { member(M) book(lentTo(M)) } if not (M =/= none) .",
    ]);
  });

  it("negates a condition of two plain conjuncts as a whole", () => {
    expect(mutatedTexts("fmod M is\n  ceq f(X) = 1 if X > 0 /\\ X < 9 .\nendfm", "condition-negated")).toEqual(["ceq f(X) = 1 if not ((X > 0) and (X < 9)) ."]);
  });

  it("does not negate the matching condition S := on", () => {
    expect(mutatedTexts("mod M is\n  crl [a] : { x } => { y(S) } if S := on .\nendm", "condition-negated")).toEqual([]);
  });

  it("does not negate a condition with a rewrite", () => {
    expect(mutatedTexts("mod M is\n  crl [a] : { x } => { y } if { x } => { z } .\nendm", "condition-negated")).toEqual([]);
  });

  it("does not negate a condition where only one conjunct is a matching", () => {
    expect(mutatedTexts("mod M is\n  crl [a] : { x } => { y(S) } if X > 0 /\\ S := on .\nendm", "condition-negated")).toEqual([]);
  });

  it("does not negate an equality condition written with a single =", () => {
    expect(mutatedTexts("fmod M is\n  ceq f(X) = 1 if g(X) = 2 .\nendfm", "condition-negated")).toEqual([]);
  });

  it("gives no mutants for a file with no rules and no equations", () => {
    expect(mutantsIn("fmod M is\n  sorts A B .\n  op a : -> A [ctor] .\nendfm")).toEqual([]);
  });

  it("lists the mutants of a file in line order", () => {
    expect(mutantsIn("mod M is\n  rl [a] : { x } => { y } .\n  eq f = if a then 1 else 2 fi .\n  rl [b] : { y } => { z } .\nendm").map(({ kind, line }) => [kind, line])).toEqual([
      ["rule-removed", 2],
      ["branches-swapped", 3],
      ["rule-removed", 4],
    ]);
  });
});
