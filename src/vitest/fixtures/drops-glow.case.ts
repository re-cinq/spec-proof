import { testModel } from "@re-cinq/spec-proof/vitest";

let lamp = "off";
let glow: string[] = [];

const start = (lamps: string[]): void => {
  lamp = lamps[0] ?? "";
  glow = [];
};

/** The planted bug: switching on a lamp that is on puts its glow out. */
const switchOn = (): void => {
  glow = lamp === "on" ? [] : ["warm"];
  lamp = "on";
};

const switchOff = (): void => {
  lamp = "off";
  glow = [];
};

/** The reader leaves glow out while there is none. */
const readLamp = () => (glow.length === 0 ? { lamp: [lamp] } : { lamp: [lamp], glow });

testModel({ checkFile: "src/vitest/fixtures/lamp.maude", module: "LAMP-CHECK" }, { start, "switch-on": switchOn, "switch-off": switchOff }, readLamp);
