import { testModel } from "@re-cinq/spec-proof/vitest";
import { LIBRARY } from "./library-model.js";
import { readLibrary, TRUSTING_TABLE } from "./trusting-library.js";

testModel(LIBRARY, TRUSTING_TABLE, readLibrary);
