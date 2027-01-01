import { testModel } from "@re-cinq/spec-proof/vitest";

let lamp = "dark";

const start = (lamps: string[]): void => {
  lamp = lamps[0] ?? "";
};

const light = (): void => {
  lamp = "lit";
};

testModel(
  { checkFile: "src/vitest/fixtures/dormant.maude", module: "DORMANT-CHECK", leftOut: { rules: { "lamp-is-mended": "a broken lamp is replaced" } } },
  { start, "lamp-lights": light },
  () => ({ lamp: [lamp] }),
);
