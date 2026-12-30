import { notWrittenYet, testModel } from "@re-cinq/spec-proof/vitest";
import { readLibrary } from "../../../examples/tutorials/library-settled/library.js";
import { LIBRARY, TABLE } from "./library-model.js";

testModel(LIBRARY, { ...TABLE, "member-reserves": (_member: string) => notWrittenYet() }, readLibrary);
