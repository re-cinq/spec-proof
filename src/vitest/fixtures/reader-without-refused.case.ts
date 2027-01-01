import { testModel } from "@re-cinq/spec-proof/vitest";
import { LIBRARY, readWithoutRefused, TABLE } from "./library-model.js";

testModel(LIBRARY, TABLE, readWithoutRefused);
