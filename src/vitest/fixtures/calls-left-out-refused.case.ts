import { testModel } from "@re-cinq/spec-proof/vitest";

let position = "closed";

const start = (door: string[]): void => {
  position = door[0] ?? "";
};

const press = (from: string, to: string) => (): void => {
  position = position === from ? to : position;
};

testModel(
  { checkFile: "src/vitest/fixtures/door.maude", module: "DOOR-CHECK", leftOut: { forbiddenCalls: { "door-opens": "the button once toggled" } } },
  { start, "door-opens": press("closed", "open"), "door-closes": press("open", "closed") },
  () => ({ door: [position] }),
);
