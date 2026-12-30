import { testModel } from "@re-cinq/spec-proof/vitest";
import { LIBRARY } from "./library-model.js";

type State = Record<string, unknown[]>;

const lend = (member: string, state: State): State => ({ reserved: [], refused: [], ...state, book: [{ lentTo: member }] });

testModel(LIBRARY, { lend });
