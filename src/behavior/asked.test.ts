import { describe, expect, it } from "vitest";
import { isAsked, requestsIn } from "./asked.js";

const SERVES = "{ ordered(TABLE) SOUP }";

describe("requestsIn", () => {
  it("finds ordered(TABLE) in the left-hand side of dish-served", () => {
    expect(requestsIn(SERVES, ["ordered"])).toEqual([{ fact: "ordered", args: ["TABLE"] }]);
  });

  it("finds the bare request closingTime and the two arguments of booked", () => {
    expect(requestsIn("{ closingTime booked(TABLE, Hour.eight) SOUP }", ["closingTime", "booked"])).toEqual([
      { fact: "closingTime", args: [] },
      { fact: "booked", args: ["TABLE", "Hour.eight"] },
    ]);
  });

  it("finds nothing for preordered(TABLE), which only ends in the name ordered", () => {
    expect(requestsIn("{ preordered(TABLE) SOUP }", ["ordered"])).toEqual([]);
  });

  it("finds nothing for ordered(dishOf(TABLE)), whose argument is a nested term", () => {
    expect(requestsIn("{ ordered(dishOf(TABLE)) SOUP }", ["ordered"])).toEqual([]);
  });
});

describe("isAsked", () => {
  it("is true for table a when the state holds ordered(a)", () => {
    expect(isAsked(SERVES, ["ordered"], { TABLE: "a" }, { ordered: ["a"] })).toEqual(true);
  });

  it("is false for table b when the state holds only ordered(a)", () => {
    expect(isAsked(SERVES, ["ordered"], { TABLE: "b" }, { ordered: ["a"] })).toEqual(false);
  });

  it("is false when the state holds no ordered at all", () => {
    expect(isAsked(SERVES, ["ordered"], { TABLE: "a" }, { served: ["a"] })).toEqual(false);
  });

  it("is true for a rule that waits for no request", () => {
    expect(isAsked("{ served(TABLE) SOUP }", ["ordered"], { TABLE: "a" }, {})).toEqual(true);
  });

  it("matches booked(a, eight) by its constant Hour.eight and refuses booked(a, nine)", () => {
    const left = "{ booked(TABLE, Hour.eight) SOUP }";

    expect([
      isAsked(left, ["booked"], { TABLE: "a" }, { booked: [["a", "eight"]] }),
      isAsked(left, ["booked"], { TABLE: "a" }, { booked: [["a", "nine"]] }),
    ]).toEqual([true, false]);
  });

  it("takes a variable the function does not take for any value", () => {
    expect(isAsked("{ booked(TABLE, HOUR) SOUP }", ["booked"], { TABLE: "a" }, { booked: [["a", "nine"]] })).toEqual(true);
  });

  it("is true for the bare request closingTime once the state holds it, false before", () => {
    expect([isAsked("{ closingTime SOUP }", ["closingTime"], {}, { closingTime: [true] }), isAsked("{ closingTime SOUP }", ["closingTime"], {}, {})]).toEqual([true, false]);
  });

  it("is true for a request with a nested term, which is not recognised", () => {
    expect(isAsked("{ ordered(dishOf(TABLE)) SOUP }", ["ordered"], { TABLE: "a" }, {})).toEqual(true);
  });

  it("matches a table that is itself a term, { corner: 2 }", () => {
    expect(isAsked(SERVES, ["ordered"], { TABLE: { corner: 2 } }, { ordered: [{ corner: 2 }] })).toEqual(true);
  });
});
