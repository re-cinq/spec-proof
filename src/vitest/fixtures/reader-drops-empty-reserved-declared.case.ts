import { testModel } from "@re-cinq/spec-proof/vitest";
import { readShelvesDropping, SHELVES, SHELVES_TABLE } from "./shelves-model.js";

testModel({ ...SHELVES, leftOut: { facts: { reserved: "an empty queue is not stored" } } }, SHELVES_TABLE, readShelvesDropping((queue) => queue.length === 0));
