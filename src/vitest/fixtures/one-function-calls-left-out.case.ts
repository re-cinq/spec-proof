import { testModel } from "@re-cinq/spec-proof/vitest";

let position = "closed";

const start = (door: string[]): void => {
  position = door[0] ?? "";
};

const pressButton = (): void => {
  position = position === "open" ? "closed" : "open";
};

testModel(
  { checkFile: "src/vitest/fixtures/door.maude", module: "DOOR-CHECK", leftOut: { forbiddenCalls: { "door-opens": "the panel has one button" } } },
  { start, "door-opens": pressButton, "door-closes": pressButton },
  () => ({ door: [position] }),
);
