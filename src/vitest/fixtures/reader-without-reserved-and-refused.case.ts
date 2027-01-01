import { testModel } from "@re-cinq/spec-proof/vitest";
import { readLibrary } from "../../../examples/tutorials/library-settled/library.js";
import { LIBRARY, TABLE } from "./library-model.js";

const readWithoutBoth = () => {
  const { reserved: _unreserved, refused: _unrefused, ...others } = readLibrary();

  return others;
};

testModel({ ...LIBRARY, leftOut: { facts: { refused: "nobody records who was turned away" } } }, TABLE, readWithoutBoth);
