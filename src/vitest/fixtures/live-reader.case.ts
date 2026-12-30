import { testModel } from "@re-cinq/spec-proof/vitest";

const door = ["closed"];

const start = (doors: string[]): void => {
  door[0] = doors[0] ?? "";
};

/** The planted bug of two-buttons, on a list the reader hands out itself. */
const pressOpen = (): void => {
  door[0] = door[0] === "open" ? "closed" : "open";
};

const pressClose = (): void => {
  door[0] = "closed";
};

testModel({ checkFile: "src/vitest/fixtures/door.maude", module: "DOOR-CHECK" }, { start, "door-opens": pressOpen, "door-closes": pressClose }, () => ({ door }));
