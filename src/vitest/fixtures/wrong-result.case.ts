import { testModel } from "@re-cinq/spec-proof/vitest";
import { LIBRARY } from "./library-model.js";

type State = Record<string, unknown[]>;

const lend = (_member: string, state: State): State => state;

testModel(LIBRARY, { lend });
