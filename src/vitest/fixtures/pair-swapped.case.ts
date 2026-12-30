import { testModel } from "@re-cinq/spec-proof/vitest";

const swap = (first: string, second: string) => ({ pair: [first, second] });

const meet = (first: string, second: string) => ({ met: [[second, first]] });

testModel({ checkFile: "src/vitest/fixtures/pair.maude", module: "PAIR-CHECK" }, { swap, meet });
