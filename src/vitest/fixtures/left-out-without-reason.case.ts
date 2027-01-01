import { testModel } from "@re-cinq/spec-proof/vitest";
import { readLibrary } from "../../../examples/tutorials/library-settled/library.js";
import { LIBRARY, TABLE } from "./library-model.js";

const readWithoutRefused = () => {
  const { refused: _unread, ...others } = readLibrary();

  return others;
};
const { "member-reserves": _leftOut, ...withoutReserving } = TABLE;

const leftOut = { facts: { refused: "" }, rules: { "member-reserves": "   " }, forbiddenCalls: { "member-borrows": "" } };

testModel({ ...LIBRARY, leftOut }, withoutReserving, readWithoutRefused);
