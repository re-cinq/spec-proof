import { testModel } from "@re-cinq/spec-proof/vitest";
import { readLibrary, reserveBook } from "../../../examples/tutorials/library-settled/library.js";
import { LIBRARY, TABLE } from "./library-model.js";

const reserveFor = (who: string): void => reserveBook(who);

testModel({ ...LIBRARY, leftOut: { forbiddenCalls: { "member-reserves": "the front desk checks" } } }, { ...TABLE, "member-reserves": reserveFor }, readLibrary);
