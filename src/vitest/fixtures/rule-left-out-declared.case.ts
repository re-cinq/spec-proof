import { testModel } from "@re-cinq/spec-proof/vitest";
import { readLibrary } from "../../../examples/tutorials/library-settled/library.js";
import { LIBRARY, TABLE } from "./library-model.js";

const { "member-reserves": _leftOut, ...withoutReserving } = TABLE;

testModel({ ...LIBRARY, leftOut: { rules: { "member-reserves": "the front desk takes reservations on paper" } } }, withoutReserving, readLibrary);
