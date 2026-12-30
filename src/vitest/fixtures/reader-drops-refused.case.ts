import { testModel } from "@re-cinq/spec-proof/vitest";
import { readLibrary } from "../../../examples/tutorials/library-settled/library.js";
import { LIBRARY, TABLE } from "./library-model.js";

const readDroppingRefused = () => {
  const { refused, ...others } = readLibrary();

  return refused.length === 0 ? { ...others, refused } : others;
};

testModel(LIBRARY, TABLE, readDroppingRefused);
