import { testModel } from "@re-cinq/spec-proof/vitest";
import { openLibrary, readLibrary } from "../../../examples/tutorials/library-settled/library.js";
import { LIBRARY, TABLE } from "./library-model.js";

const openEmptyLibrary = (_members: string[]): void => openLibrary([]);

testModel(LIBRARY, { ...TABLE, start: openEmptyLibrary }, readLibrary);
