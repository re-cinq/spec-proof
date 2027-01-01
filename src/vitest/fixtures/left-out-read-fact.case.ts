import { testModel } from "@re-cinq/spec-proof/vitest";
import { readLibrary } from "../../../examples/tutorials/library-settled/library.js";
import { LIBRARY, TABLE } from "./library-model.js";

testModel({ ...LIBRARY, leftOut: { facts: { refused: "nobody records who was turned away" } } }, TABLE, readLibrary);
