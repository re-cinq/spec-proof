import { testModel } from "@re-cinq/spec-proof/vitest";

let position = "closed";

const start = (door: string[]): void => {
  position = door[0] ?? "";
};

testModel(
  { checkFile: "src/vitest/fixtures/door.maude", module: "DOOR-CHECK", leftOut: { rules: { "door-closes": "a spring closes the door" } } },
  { start, "door-opens": () => undefined },
  () => ({ door: [position] }),
);
