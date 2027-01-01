import { testModel } from "@re-cinq/spec-proof/vitest";
import { openKitchen, ORDERS, readKitchen, serve } from "./kitchen.js";

const leftOut = { forbiddenCalls: { "dish-served": "the waiter checks the order" } };

testModel({ ...ORDERS, requests: ["ordered"], leftOut }, { start: openKitchen, "dish-served": serve }, readKitchen);
