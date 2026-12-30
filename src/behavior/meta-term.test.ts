import { expect, it } from "vitest";
import { parseMetaStep, parseMetaTerm, type MetaTerm } from "./meta-term.js";

const constant = (symbol: string): MetaTerm => ({ symbol, args: [] });
const applied = (symbol: string, ...args: MetaTerm[]): MetaTerm => ({ symbol, args });
it("parses '0.Zero as the constant 0.Zero with no arguments", () => {
  expect(parseMetaTerm("'0.Zero")).toEqual(constant("0.Zero"));
});

it("parses 'book['lentTo['anna.Member]] as book over lentTo over anna.Member", () => {
  expect(parseMetaTerm("'book['lentTo['anna.Member]]")).toEqual(applied("book", applied("lentTo", constant("anna.Member"))));
});

it("parses a backquoted '`{_`} state as {_} over __ with its three facts", () => {
  expect(parseMetaTerm("'`{_`}['__['member['Member.anna.Member], 'member['Member.ben.Member], 'book['Shelf.onShelf.Shelf]]]")).toEqual(
    applied(
      "{_}",
      applied(
        "__",
        applied("member", constant("Member.anna.Member")),
        applied("member", constant("Member.ben.Member")),
        applied("book", constant("Shelf.onShelf.Shelf")),
      ),
    ),
  );
});

it("parses '-_['s_^2['0.Zero]] as -_ over s_^2 over 0.Zero", () => {
  expect(parseMetaTerm("'-_['s_^2['0.Zero]]")).toEqual(applied("-_", applied("s_^2", constant("0.Zero"))));
});

it('parses \'f[\'"a b, c".String, \'0.Zero] keeping the spaces and comma of the string', () => {
  expect(parseMetaTerm('\'f[\'"a b, c".String, \'0.Zero]')).toEqual(applied("f", constant('"a b, c".String'), constant("0.Zero")));
});

it('parses a string holding an escaped quote \\" as one symbol', () => {
  expect(parseMetaTerm('\'f[\'"say \\"hi], there".String]')).toEqual(applied("f", constant('"say \\"hi], there".String')));
});

it("parses 'none.Soup as the constant none.Soup", () => {
  expect(parseMetaTerm("'none.Soup")).toEqual(constant("none.Soup"));
});

it("reads the state and three bindings from a metaApply answer spanning several lines", () => {
  const answer = `{'\`{_\`}['__['member['Member.anna.Member], 'member['Member.ben.Member], 'book['lentTo['Member.anna.Member]], 'reserved['Member.ben.Member]]], 'State, 
  'MEMBER:Member <- 'Member.ben.Member ; 
  'OTHER:Member <- 'Member.anna.Member ; 
  'SOUP:Soup <- 'member['Member.anna.Member]}`;

  expect(parseMetaStep(answer)).toEqual({
    state: applied(
      "{_}",
      applied(
        "__",
        applied("member", constant("Member.anna.Member")),
        applied("member", constant("Member.ben.Member")),
        applied("book", applied("lentTo", constant("Member.anna.Member"))),
        applied("reserved", constant("Member.ben.Member")),
      ),
    ),
    bindings: [
      { variable: "MEMBER", sort: "Member", value: constant("Member.ben.Member") },
      { variable: "OTHER", sort: "Member", value: constant("Member.anna.Member") },
      { variable: "SOUP", sort: "Soup", value: applied("member", constant("Member.anna.Member")) },
    ],
  });
});

it("reads no bindings from an answer with (none).Substitution", () => {
  expect(parseMetaStep("{'none.Soup, 'State, \n  (none).Substitution}")).toEqual({ state: constant("none.Soup"), bindings: [] });
});

it("reads null from the answer (failure).ResultTriple?", () => {
  expect(parseMetaStep("(failure).ResultTriple?")).toEqual(null);
});
