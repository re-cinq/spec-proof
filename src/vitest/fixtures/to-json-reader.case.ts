import { testModel } from "@re-cinq/spec-proof/vitest";
import { readLibrary } from "../../../examples/tutorials/library-settled/library.js";
import { LIBRARY, TABLE } from "./library-model.js";

/** A place of the book as a project's own class: the fields the model names, and a toJSON that writes something else. */
class Place {
  constructor(fields: object) {
    Object.assign(this, fields);
  }

  toJSON(): string {
    return "a place";
  }
}

const readWithPlaces = () => {
  const read = readLibrary();

  return { ...read, book: read.book.map((place) => (typeof place === "object" ? new Place(place) : place)) };
};

testModel(LIBRARY, TABLE, readWithPlaces);
