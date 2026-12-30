import { expect, it } from "vitest";
import { callArguments, matchByName, offeredFor, parametersOf, type AnyFunction } from "./parameter-names.js";
import { parameterWithoutValue } from "./messages.js";

const fromSource = (source: string) => new Function(`return ${source}`)() as AnyFunction;
it("reads member and other from the arrow (member, other) => {}", () => {
  expect(parametersOf((member: string, other: string) => [member, other])).toEqual({ names: ["member", "other"] });
});

it("reads member from the bare arrow member => 1", () => {
  expect(parametersOf(fromSource("member => 1"))).toEqual({ names: ["member"] });
});

it("reads member from async (member) => {}", () => {
  expect(parametersOf(fromSource("async (member) => {}"))).toEqual({ names: ["member"] });
});

it("reads member from function named(member) {}", () => {
  expect(parametersOf(fromSource("function named(member) {}"))).toEqual({ names: ["member"] });
});

it("reads a and b from the anonymous function (a, b) {}", () => {
  expect(parametersOf(fromSource("function (a, b) {}"))).toEqual({ names: ["a", "b"] });
});

it("reads a from async function f(a) {}", () => {
  expect(parametersOf(fromSource("async function f(a) {}"))).toEqual({ names: ["a"] });
});

it("reads member from the method borrow(member) of an object literal", () => {
  expect(parametersOf(fromSource("({ borrow(member) {} }).borrow"))).toEqual({ names: ["member"] });
});

it("reads member from the method borrow(member) of a class instance", () => {
  expect(parametersOf(fromSource("new (class { borrow(member) {} })().borrow"))).toEqual({ names: ["member"] });
});

it("reads no names from the function () => 1", () => {
  expect(parametersOf(() => 1)).toEqual({ names: [] });
});

it("calls a destructured first parameter unreadable", () => {
  expect(parametersOf(fromSource("({ member }) => member"))).toEqual({ unreadable: "the first one is destructured" });
});

it("says the second one has a default value for (member, other = 1) => {}", () => {
  expect(parametersOf(fromSource("(member, other = 1) => {}"))).toEqual({ unreadable: "the second one has a default value" });
});

it("says the second one has a default value for (member, options = {}) => {}", () => {
  expect(parametersOf(fromSource("(member, options = {}) => {}"))).toEqual({ unreadable: "the second one has a default value" });
});

it("says the first one has a default value for (member = first(), other) => {}", () => {
  expect(parametersOf(fromSource("(member = first(), other) => {}"))).toEqual({ unreadable: "the first one has a default value" });
});

it("says the second one is a rest parameter for (member, ...others) => {}", () => {
  expect(parametersOf(fromSource("(member, ...others) => {}"))).toEqual({ unreadable: "the second one is a rest parameter" });
});

it("calls a bound function unreadable as a bound or a built-in function", () => {
  expect(parametersOf(((member: string) => member).bind(null))).toEqual({ unreadable: "it is a bound or a built-in function" });
});

it("calls Math.max unreadable as a bound or a built-in function", () => {
  expect(parametersOf(Math.max)).toEqual({ unreadable: "it is a bound or a built-in function" });
});

it("reads member and other when a line comment follows member", () => {
  expect(parametersOf(fromSource("(member, // who borrows\n other) => {}"))).toEqual({ names: ["member", "other"] });
});

it('reads member from the quoted method "member-borrows"(member) {}', () => {
  expect(parametersOf(fromSource('({ "member-borrows"(member) {} })["member-borrows"]'))).toEqual({ names: ["member"] });
});

it("gives the parameter member the offered MEMBER", () => {
  expect(offeredFor("member", ["MEMBER"], false)).toEqual("MEMBER");
});

it("gives the parameter held_for the offered HeldFor", () => {
  expect(offeredFor("held_for", ["HeldFor"], false)).toEqual("HeldFor");
});

it("gives the parameter members the offered member when plurals count", () => {
  expect(offeredFor("members", ["member", "book"], true)).toEqual("member");
});

it("gives the parameter book the offered book when plurals count", () => {
  expect(offeredFor("book", ["member", "book"], true)).toEqual("book");
});

it("gives the parameter members nothing from MEMBER when plurals do not count", () => {
  expect(offeredFor("members", ["MEMBER"], false)).toEqual(undefined);
});

it("prefers the offered members over member for the parameter members", () => {
  expect(offeredFor("members", ["member", "members"], true)).toEqual("members");
});

it("returns the args ben, anna in the order of the parameters other, member", () => {
  expect(matchByName(["other", "member"], { MEMBER: "anna", OTHER: "ben" }, false)).toEqual({ args: ["ben", "anna"], unmatched: [] });
});

it("lists who as unmatched when only MEMBER is offered", () => {
  expect(matchByName(["member", "who"], { MEMBER: "anna" }, false)).toMatchObject({ unmatched: ["who"] });
});

it("leaves nothing unmatched for one parameter and two offered values", () => {
  expect(matchByName(["member"], { MEMBER: "anna", OTHER: "ben" }, false)).toEqual({ args: ["anna"], unmatched: [] });
});

it("says the first one has a default value for (list = []) => {}", () => {
  expect(parametersOf(fromSource("(list = []) => {}"))).toEqual({ unreadable: "the first one has a default value" });
});

it("returns only the argument anna for member and who when only MEMBER is offered", () => {
  expect(matchByName(["member", "who"], { MEMBER: "anna" }, false)).toEqual({ args: ["anna"], unmatched: ["who"] });
});

it('refuses to call reserveFor when "who" is not among the offered MEMBER', () => {
  expect(() => callArguments("reserveFor", ["member", "who"], { MEMBER: "anna" }, false)).toThrow(new Error(parameterWithoutValue("reserveFor", "who", ["MEMBER"])));
});

it("gives the parameters memberID and memberId their own values when both are offered", () => {
  expect(matchByName(["memberID", "memberId"], { memberID: "anna", memberId: "ben" }, false)).toEqual({ args: ["anna", "ben"], unmatched: [] });
});

it("gives the parameter memberid nothing when memberID and memberId are offered", () => {
  expect(offeredFor("memberid", ["memberID", "memberId"], false)).toEqual(undefined);
});

it("gives the parameter memberPrime the offered MEMBER' beside MEMBER", () => {
  expect(offeredFor("memberPrime", ["MEMBER", "MEMBER'"], false)).toEqual("MEMBER'");
});
