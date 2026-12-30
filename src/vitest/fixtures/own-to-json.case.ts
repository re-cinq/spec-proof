import { testModel } from "@re-cinq/spec-proof/vitest";

/** A door that writes itself as its position, through a toJSON that is a field of the object. */
class Door {
  position = "closed";

  toJSON = (): string => this.position;
}

const door = new Door();

const start = (doors: string[]): void => {
  door.position = doors[0] ?? "";
};

/** The planted bug of two-buttons. */
const pressOpen = (): void => {
  door.position = door.position === "open" ? "closed" : "open";
};

const pressClose = (): void => {
  door.position = "closed";
};

testModel({ checkFile: "src/vitest/fixtures/door.maude", module: "DOOR-CHECK" }, { start, "door-opens": pressOpen, "door-closes": pressClose }, () => ({ door: [door] }));
