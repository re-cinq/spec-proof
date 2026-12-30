import { testModel } from "@re-cinq/spec-proof/vitest";
import { readLibrary } from "../../../examples/tutorials/library-settled/library.js";
import { LIBRARY, TABLE } from "./library-model.js";

const readBooks = () => {
  const { book, ...others } = readLibrary();

  return { ...others, books: book };
};

testModel(LIBRARY, TABLE, readBooks);
