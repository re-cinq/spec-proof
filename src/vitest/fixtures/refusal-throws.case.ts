import { testModel } from "@re-cinq/spec-proof/vitest";
import { enforce } from "../../enforce.js";

let position = "closed";

const start = (door: string[]): void => {
  position = door[0] ?? "";
};

const pressOpen = (): void => {
  enforce(position === "closed", "the door is open already");
  position = "open";
};

const pressClose = (): void => {
  enforce(position === "open", "the door is closed already");
  position = "closed";
};

testModel({ checkFile: "src/vitest/fixtures/door.maude", module: "DOOR-CHECK" }, { start, "door-opens": pressOpen, "door-closes": pressClose }, () => ({ door: [position] }));
