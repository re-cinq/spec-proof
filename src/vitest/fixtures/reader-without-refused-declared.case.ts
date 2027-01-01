import { testModel } from "@re-cinq/spec-proof/vitest";
import { LIBRARY, readWithoutRefused, TABLE } from "./library-model.js";

testModel({ ...LIBRARY, leftOut: { facts: { refused: "nobody records who was turned away" } } }, TABLE, readWithoutRefused);
