import { testModel } from "@re-cinq/spec-proof/vitest";
import { openLibrary, readLibrary } from "../../../examples/tutorials/library-settled/library.js";
import { LIBRARY, TABLE } from "./library-model.js";

const openWithCleo = (members: string[]): void => {
  members.push("cleo");
  openLibrary(members);
};

testModel(LIBRARY, { ...TABLE, start: openWithCleo }, readLibrary);
