import { describe, expect, it } from "vitest";
import { parseMetaTerm } from "./meta-term.js";
import { frozen, plainState, plainValue, sameBag, sameState, spelled } from "./plain-value.js";

const valueOf = (text: string) => plainValue(parseMetaTerm(text));
const stateOf = (text: string) => plainState(parseMetaTerm(text));
it('turns Member.anna.Member into "anna"', () => {
  expect(valueOf("'Member.anna.Member")).toEqual("anna");
});

it('turns Shelf.onShelf.Shelf into "onShelf"', () => {
  expect(valueOf("'Shelf.onShelf.Shelf")).toEqual("onShelf");
});

it('turns the constant open.Fact into "open"', () => {
  expect(valueOf("'open.Fact")).toEqual("open");
});

it("turns true.Bool into true", () => {
  expect(valueOf("'true.Bool")).toEqual(true);
});

it("turns false.Bool into false", () => {
  expect(valueOf("'false.Bool")).toEqual(false);
});

it("turns 0.Zero into 0", () => {
  expect(valueOf("'0.Zero")).toEqual(0);
});

it("turns s_^3['0.Zero] into 3", () => {
  expect(valueOf("'s_^3['0.Zero]")).toEqual(3);
});

it("turns s_['0.Zero] into 1", () => {
  expect(valueOf("'s_['0.Zero]")).toEqual(1);
});

it("turns -_['s_^2['0.Zero]] into -2", () => {
  expect(valueOf("'-_['s_^2['0.Zero]]")).toEqual(-2);
});

it("turns 1.5.Float into 1.5", () => {
  expect(valueOf("'1.5.Float")).toEqual(1.5);
});

it('turns "a b, c".String into the text a b, c', () => {
  expect(valueOf('\'"a b, c".String')).toEqual("a b, c");
});

it('turns lentTo(anna) into { lentTo: "anna" }', () => {
  expect(valueOf("'lentTo['Member.anna.Member]")).toEqual({ lentTo: "anna" });
});

it('turns pair(anna, 3) into { pair: ["anna", 3] }', () => {
  expect(valueOf("'pair['Member.anna.Member, 's_^3['0.Zero]]")).toEqual({ pair: ["anna", 3] });
});

it("keys a {_} state by fact name with a list for each fact", () => {
  expect(stateOf("'`{_`}['__['member['Member.anna.Member], 'member['Member.ben.Member], 'book['lentTo['Member.anna.Member]]]]")).toEqual({
    member: ["anna", "ben"],
    book: [{ lentTo: "anna" }],
  });
});

it("keys a bare __ soup of member(anna) and book(onShelf) by member and book", () => {
  expect(stateOf("'__['member['Member.anna.Member], 'book['Shelf.onShelf.Shelf]]")).toEqual({ member: ["anna"], book: ["onShelf"] });
});

it('turns the single fact member(anna) into { member: ["anna"] }', () => {
  expect(stateOf("'member['Member.anna.Member]")).toEqual({ member: ["anna"] });
});

it("turns none.Soup into the empty state {}", () => {
  expect(stateOf("'none.Soup")).toEqual({});
});

it("turns the constant fact open.Fact into { open: [true] }", () => {
  expect(stateOf("'open.Fact")).toEqual({ open: [true] });
});

it('turns loan(anna, 3) into { loan: [["anna", 3]] }', () => {
  expect(stateOf("'loan['Member.anna.Member, 's_^3['0.Zero]]")).toEqual({ loan: [["anna", 3]] });
});

it('holds ["anna", "ben"] and ["ben", "anna"] to be the same bag', () => {
  expect(sameBag(["anna", "ben"], ["ben", "anna"])).toEqual(true);
});

it('holds ["a", "a"] and ["a"] to be different bags', () => {
  expect(sameBag(["a", "a"], ["a"])).toEqual(false);
});

it('holds ["a", "a", "b"] and ["a", "b", "b"] to be different bags', () => {
  expect(sameBag(["a", "a", "b"], ["a", "b", "b"])).toEqual(false);
});

it("holds a missing reserved key and reserved: [] to be the same state", () => {
  expect(sameState({ member: ["anna"] }, { member: ["anna"], reserved: [] })).toEqual(true);
});

it("ignores the order of keys inside nested objects when comparing states", () => {
  expect(sameState({ book: [{ by: { name: "anna", since: 1 } }] }, { book: [{ by: { since: 1, name: "anna" } }] })).toEqual(true);
});

it('holds book: ["onShelf"] and book: [{ heldFor: "ben" }] to be different states', () => {
  expect(sameState({ book: ["onShelf"] }, { book: [{ heldFor: "ben" }] })).toEqual(false);
});

it('turns the string Maude prints as "Zo\\303\\253".String into Zoë', () => {
  expect(valueOf('\'"Zo\\303\\253".String')).toEqual("Zoë");
});

it('turns "a\\001\\n\\"b".String into a, the control character 1, a newline, a quote and b', () => {
  expect(valueOf('\'"a\\001\\n\\"b".String')).toEqual('a\u0001\n"b');
});

it("turns 1.0e+30.FiniteFloat into 1e30", () => {
  expect(valueOf("'1.0e+30.FiniteFloat")).toEqual(1e30);
});

it('keys the fact constructor(anna) as { constructor: ["anna"] }', () => {
  expect(stateOf("'constructor['Member.anna.Member]")).toEqual({ constructor: ["anna"] });
});

it("holds constructor: [] and a missing constructor key to be the same state", () => {
  expect(sameState({ constructor: [] }, {})).toEqual(true);
});

describe("frozen", () => {
  it('keeps { position: "open" } after the live object changes its position to closed', () => {
    const door = { position: "open" };
    const kept = frozen(door);

    door.position = "closed";

    expect(kept).toEqual({ position: "open" });
  });

  it("spells a frozen value as the value was spelled, also with a toJSON of its own", () => {
    const door = { position: "open", toJSON: (): string => "a door" };

    expect([frozen(door), spelled(frozen(door)), frozen(undefined)]).toEqual(["a door", spelled(door), undefined]);
  });
});
