import { testModel } from "@re-cinq/spec-proof/vitest";
import { readLibrary } from "../../../examples/tutorials/library-settled/library.js";
import { LIBRARY, TABLE } from "./library-model.js";

const live: Record<string, unknown[]> = {};

const readTheSameObject = () => {
  const { refused, ...others } = readLibrary();

  Object.keys(live).forEach((fact) => delete live[fact]);

  return Object.assign(live, refused.length === 0 ? { ...others, refused } : others);
};

testModel(LIBRARY, TABLE, readTheSameObject);
