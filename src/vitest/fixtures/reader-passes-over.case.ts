import { testModel } from "@re-cinq/spec-proof/vitest";
import { readLibrary } from "../../../examples/tutorials/library-settled/library.js";
import { LIBRARY, TABLE } from "./library-model.js";

const readPassingOver = () => {
  const read = readLibrary();

  return { ...read, passedOver: read.refused };
};

testModel(LIBRARY, TABLE, readPassingOver);
