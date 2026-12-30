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

testModel({ checkFile: "src/vitest/fixtures/shelves.maude", module: "SHELVES-CHECK" }, { start, "member-leaves": leave }, () => ({ member: enrolled, reserved: waiting }));
