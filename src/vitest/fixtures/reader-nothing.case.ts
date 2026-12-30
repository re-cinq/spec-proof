import { testModel } from "@re-cinq/spec-proof/vitest";
import { LIBRARY, TABLE } from "./library-model.js";

const readNothing = () => ({});

testModel(LIBRARY, TABLE, readNothing);
