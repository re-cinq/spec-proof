import { describe, expect, it } from "vitest";
import { tellStory } from "./tell-story.js";

const library = (statement: string): string[] =>
  tellStory({ checkFile: "examples/library/check.maude", module: "LIBRARY-CHECK", start: "library", statement });

describe("tellStory", () => {
  it("tells the four steps to a book held for Ben after Ben gave his reservation up", () => {
    expect(library("reservations:R6")).toEqual([
      "Given:",
      "     Anna is a member.",
      "     Ben is a member.",
      "     The book is on the shelf.",
      "1. A member borrows the book.",
      "     Anna has the book.",
      "2. Another member reserves the book.",
      "     Ben has a reservation.",
      "3. The member returns the book.",
      "     The book is held for Ben.",
      "4. The member gives the reservation up.",
      "     Ben no longer has a reservation.",
      "Broken: reservations:R6, a held book is held for a member who still has a reservation.",
    ]);
  });

  it("ends the story of two statements giving POST /loans two statuses with the agreement rule", () => {
    expect(library("agreement").at(-1)).toBe(
      "Broken: agreement, no two statements say different things about one subject.",
    );
  });

  it("refuses lending:L9, a statement no model states", () => {
    expect(() => library("lending:L9")).toThrow(
      new Error('LIBRARY-CHECK has no statement lending:L9 that answers from start("library")'),
    );
  });
});
