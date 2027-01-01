import { notWrittenYet, testModel } from "@re-cinq/spec-proof/vitest";
import { LIBRARY } from "./library-model.js";

testModel(LIBRARY, { lend: (_member: string, _state: object) => notWrittenYet() });
