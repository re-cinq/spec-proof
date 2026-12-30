import { describe, expect, it } from "vitest";
import { forbiddenCalls } from "./forbidden-calls.js";

const returns = (member: string) => ({ rule: "member-returns", values: { MEMBER: member } });
const reserves = (member: string, other: string) => ({ rule: "member-reserves", values: { MEMBER: member, OTHER: other } });

describe("forbiddenCalls", () => {
  it("lists member-returns(ben) where the model allows only member-returns(anna)", () => {
    expect(forbiddenCalls([returns("anna")], [returns("anna"), returns("ben")])).toEqual([returns("ben")]);
  });

  it("lists every call of a rule that does not fire in the state", () => {
    expect(forbiddenCalls([], [returns("anna"), returns("ben")])).toEqual([returns("anna"), returns("ben")]);
  });

  it("combines the values of the variables, so member-reserves(anna, anna) is listed though no step makes it", () => {
    expect(forbiddenCalls([reserves("ben", "anna")], [reserves("ben", "anna"), reserves("anna", "ben")])).toEqual([
      reserves("ben", "ben"),
      reserves("anna", "anna"),
      reserves("anna", "ben"),
    ]);
  });

  it("takes a call for allowed whatever the order of its variables", () => {
    const swapped = { rule: "member-reserves", values: { OTHER: "anna", MEMBER: "ben" } };

    expect(forbiddenCalls([swapped], [reserves("ben", "anna")])).toEqual([]);
  });

  it("lists a rule without variables where it does not fire", () => {
    expect(forbiddenCalls([], [{ rule: "library-closes", values: {} }])).toEqual([{ rule: "library-closes", values: {} }]);
  });

  it("lists member-returns(cleo), a value the model declares for MEMBER though no step returns for cleo", () => {
    expect(forbiddenCalls([returns("anna")], [returns("anna")], { "member-returns": { MEMBER: ["anna", "cleo"] } })).toEqual([returns("cleo")]);
  });

  it("adds no call for the values declared for another rule", () => {
    expect(forbiddenCalls([returns("anna")], [returns("anna")], { "member-reserves": { MEMBER: ["cleo"] } })).toEqual([]);
  });

  it("lists nothing when every call is allowed", () => {
    expect(forbiddenCalls([returns("anna")], [returns("anna")])).toEqual([]);
  });
});
