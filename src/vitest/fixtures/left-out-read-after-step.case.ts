import { testModel } from "@re-cinq/spec-proof/vitest";
import { readLibrary } from "../../../examples/tutorials/library-settled/library.js";
import { LIBRARY, TABLE } from "./library-model.js";

const readRefusedOnceAsked = (): Record<string, unknown[]> => {
  const { refused = [], ...others } = readLibrary();

  return refused.length === 0 ? others : { ...others, refused };
};

testModel({ ...LIBRARY, leftOut: { facts: { refused: "nobody records who was turned away" } } }, TABLE, readRefusedOnceAsked);
