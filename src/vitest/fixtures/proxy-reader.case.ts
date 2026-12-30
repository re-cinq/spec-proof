import { testModel } from "@re-cinq/spec-proof/vitest";

/** A reactive store hands its lists out behind a proxy, which no structured clone copies. */
const door = new Proxy(["closed"], {});

const start = (doors: string[]): void => {
  door[0] = doors[0] ?? "";
};

const pressOpen = (): void => {
  door[0] = "open";
};

const pressClose = (): void => {
  door[0] = "closed";
};

testModel({ checkFile: "src/vitest/fixtures/door.maude", module: "DOOR-CHECK" }, { start, "door-opens": pressOpen, "door-closes": pressClose }, () => ({ door }));
