import { testModel } from "@re-cinq/spec-proof/vitest";
import { readLibrary } from "../../../examples/tutorials/library-settled/library.js";
import { LIBRARY, TABLE } from "./library-model.js";

const returnToLockedShelf = (_member: string): never => {
  throw new Error("the shelf is locked");
};

testModel(LIBRARY, { ...TABLE, "member-returns": returnToLockedShelf }, readLibrary);
