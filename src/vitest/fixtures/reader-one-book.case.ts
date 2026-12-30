import { testModel } from "@re-cinq/spec-proof/vitest";
import { readLibrary } from "../../../examples/tutorials/library-settled/library.js";
import { LIBRARY, TABLE } from "./library-model.js";

const readOneBook = () => ({ ...readLibrary(), book: "onShelf" });

testModel(LIBRARY, TABLE, readOneBook);
