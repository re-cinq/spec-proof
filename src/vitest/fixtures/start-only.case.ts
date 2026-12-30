import { testModel } from "@re-cinq/spec-proof/vitest";
import { openLibrary, readLibrary } from "../../../examples/tutorials/library-settled/library.js";
import { LIBRARY } from "./library-model.js";

testModel(LIBRARY, { start: openLibrary }, readLibrary);
