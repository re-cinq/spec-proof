import { testModel } from "@re-cinq/spec-proof/vitest";

let enrolled: string[] = [];
let waiting: string[] = [];

const start = (members: string[], reserved: string[]): void => {
  enrolled = members;
  waiting = reserved;
};

const leave = (member: string): void => {
  enrolled = enrolled.filter((one) => one !== member);
};

const read = () => (waiting.length === 0 ? { member: enrolled } : { member: enrolled, reserved: waiting });

testModel({ checkFile: "src/vitest/fixtures/shelves.maude", module: "SHELVES-CHECK", leftOut: { facts: { reserved: "an empty queue is not stored" } } }, { start, "member-leaves": leave }, read);
