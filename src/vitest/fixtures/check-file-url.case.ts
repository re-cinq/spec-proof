import { testModel } from "@re-cinq/spec-proof/vitest";
import { readLibrary } from "../../../examples/tutorials/library-settled/library.js";
import { LIBRARY, TABLE } from "./library-model.js";

const checkFile = new URL("../../../examples/tutorials/library-settled/check.maude", import.meta.url);

testModel({ ...LIBRARY, checkFile }, TABLE, readLibrary);
