import { testModel } from "@re-cinq/spec-proof/vitest";
import { LIBRARY, readWithoutRefused, TABLE_WITHOUT_RESERVING } from "./library-model.js";

const leftOut = { facts: { refused: "" }, rules: { "member-reserves": "   " }, forbiddenCalls: { "member-borrows": "" } };

testModel({ ...LIBRARY, leftOut }, TABLE_WITHOUT_RESERVING, readWithoutRefused);
