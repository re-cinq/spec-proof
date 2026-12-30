import { testModel } from "@re-cinq/spec-proof/vitest";
import { LIBRARY } from "./library-model.js";

type State = Record<string, unknown[]>;

const lend = (member: string, state: State): State => ({ ...state, book: [{ lentTo: member }] });

const giveBack = (_member: string, state: State): State => {
  const [waiting] = state.reserved ?? [];

  return { ...state, book: [waiting === undefined ? "onShelf" : { heldFor: waiting }] };
};

testModel(LIBRARY, { lend, giveBack });
