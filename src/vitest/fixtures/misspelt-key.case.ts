import { testModel } from "@re-cinq/spec-proof/vitest";
import { borrowBook, readLibrary } from "../../../examples/tutorials/library-settled/library.js";
import { LIBRARY, TABLE } from "./library-model.js";

const { "member-borrows": _renamed, ...others } = TABLE;

testModel(LIBRARY, { ...others, "member-borows": borrowBook }, readLibrary);
