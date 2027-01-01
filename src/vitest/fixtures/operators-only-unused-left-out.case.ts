import { testModel } from "@re-cinq/spec-proof/vitest";
import { LIBRARY } from "./library-model.js";

type State = Record<string, unknown[]>;

const lend = (member: string, state: State): State => ({ ...state, book: [{ lentTo: member }] });

const leftOut = {
  facts: { refused: "nobody records who was turned away" },
  rules: { "member-borrows": "the desk lends" },
  forbiddenCalls: { "member-returns": "the desk checks" },
};

testModel({ ...LIBRARY, leftOut }, { lend });
