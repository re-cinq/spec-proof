import { testModel } from "@re-cinq/spec-proof/vitest";
import { readLibrary } from "../../../examples/tutorials/library-settled/library.js";
import { LIBRARY, TABLE } from "./library-model.js";

const leftOut = {
  facts: { refusd: "nobody records who was turned away" },
  rules: { "member-borows": "the front desk lends by hand" },
  forbiddenCalls: { "member-borows": "the front desk checks the shelf" },
};

testModel({ ...LIBRARY, leftOut }, TABLE, readLibrary);
