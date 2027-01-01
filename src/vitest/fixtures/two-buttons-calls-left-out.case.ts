import { testModel } from "@re-cinq/spec-proof/vitest";

let position = "closed";

const start = (door: string[]): void => {
  position = door[0] ?? "";
};

const pressOpen = (): void => {
  position = position === "open" ? "closed" : "open";
};

const pressClose = (): void => {
  position = "closed";
};

testModel(
  { checkFile: "src/vitest/fixtures/door.maude", module: "DOOR-CHECK", leftOut: { forbiddenCalls: { "door-opens": "the panel disables the open button" } } },
  { start, "door-opens": pressOpen, "door-closes": pressClose },
  () => ({ door: [position] }),
);
