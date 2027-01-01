import { testModel } from "@re-cinq/spec-proof/vitest";

let position = "closed";

const start = (door: string[]): void => {
  position = door[0] ?? "";
};

const pressClose = (): void => {
  position = "closed";
};

testModel(
  { checkFile: "src/vitest/fixtures/door.maude", module: "DOOR-CHECK", leftOut: { rules: { "door-opens": "a motor opens the door" } } },
  { start, "door-closes": pressClose },
  () => ({ door: [position] }),
);
