import { testModel } from "@re-cinq/spec-proof/vitest";
import { openKitchen, ORDERS, readKitchen, serve } from "./kitchen.js";

testModel({ ...ORDERS, requests: ["ordered"] }, { start: openKitchen, "dish-served": serve }, readKitchen);
