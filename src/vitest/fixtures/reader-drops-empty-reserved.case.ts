import { testModel } from "@re-cinq/spec-proof/vitest";
import { readShelvesDropping, SHELVES, SHELVES_TABLE } from "./shelves-model.js";

testModel(SHELVES, SHELVES_TABLE, readShelvesDropping((queue) => queue.length === 0));
