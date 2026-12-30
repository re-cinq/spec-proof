import { testModel } from "@re-cinq/spec-proof/vitest";
import { readLibrary } from "../../../examples/tutorials/library-settled/library.js";
import { TABLE } from "./library-model.js";

testModel({ checkFile: "src/vitest/fixtures/broken.maude", module: "BROKEN-CHECK" }, TABLE, readLibrary);
