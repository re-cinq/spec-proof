import { expect, it } from "vitest";
import { shortestPaths } from "./shortest-paths.js";

const arc = (from: number, to: number, rule: string) => ({ from, to, rule });
it("gives state 0 the empty path when there are no arcs", () => {
  expect(Object.fromEntries(shortestPaths([]))).toEqual({ 0: [] });
});

it("gives state 2 the arcs borrow then reserve of the way 0, 1, 2", () => {
  expect(Object.fromEntries(shortestPaths([arc(0, 1, "borrow"), arc(1, 2, "reserve")]))).toEqual({
    0: [],
    1: [arc(0, 1, "borrow")],
    2: [arc(0, 1, "borrow"), arc(1, 2, "reserve")],
  });
});

it("has no entry for state 3, which is unreachable from state 0", () => {
  expect(Object.fromEntries(shortestPaths([arc(0, 1, "borrow"), arc(2, 3, "return")]))).toEqual({ 0: [], 1: [arc(0, 1, "borrow")] });
});

it("takes the direct arc to state 2 over the longer way through state 1", () => {
  expect(shortestPaths([arc(0, 1, "borrow"), arc(1, 2, "reserve"), arc(0, 2, "jump")]).get(2)).toEqual([arc(0, 2, "jump")]);
});

it("ends on the cycle 0, 1, 0 and keeps the empty path for state 0", () => {
  expect(Object.fromEntries(shortestPaths([arc(0, 1, "borrow"), arc(1, 0, "return"), arc(1, 1, "stay")]))).toEqual({
    0: [],
    1: [arc(0, 1, "borrow")],
  });
});
