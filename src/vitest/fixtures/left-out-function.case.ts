import { testModel } from "@re-cinq/spec-proof/vitest";
import { readLibrary } from "../../../examples/tutorials/library-settled/library.js";
import { LIBRARY, TABLE } from "./library-model.js";

testModel({ ...LIBRARY, leftOut: { rules: { "member-reserves": "the front desk takes reservations on paper" } } }, TABLE, readLibrary);
