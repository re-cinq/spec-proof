import { testModel } from "@re-cinq/spec-proof/vitest";

let lamp = "off";

const start = (lamps: string[]): void => {
  lamp = lamps[0] ?? "";
};

const switchOn = (): void => {
  lamp = "on";
};

const hum = (): void => undefined;

const ring = (): void => undefined;

testModel(
  {
    checkFile: "src/vitest/fixtures/bell.maude",
    module: "BELL-CHECK",
    leftOut: { facts: { bell: "nobody hears the bell" }, forbiddenCalls: { "lamp-hums": "humming changes nothing" } },
  },
  { start, "switch-on": switchOn, "lamp-hums": hum, "bell-rings": ring },
  () => ({ lamp: [lamp] }),
);
