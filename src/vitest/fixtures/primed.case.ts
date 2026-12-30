import { testModel } from "@re-cinq/spec-proof/vitest";

let holders: string[] = [];
let waiting: string[] = [];

const start = (holds: string[], waits: string[]): void => {
  holders = holds;
  waiting = waits;
};

const pass = (member: string, memberPrime: string): void => {
  holders = holders.map((one) => (one === member ? memberPrime : one));
  waiting = waiting.filter((one) => one !== memberPrime);
};

testModel({ checkFile: "src/vitest/fixtures/primed.maude", module: "PRIMED-CHECK" }, { start, "member-passes": pass }, () => ({ holds: holders, waits: waiting }));
