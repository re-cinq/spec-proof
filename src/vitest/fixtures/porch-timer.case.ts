import { testModel } from "@re-cinq/spec-proof/vitest";

let lamp = "dark";

const start = (lamps: string[]): void => {
  lamp = lamps[0] ?? "";
};

const light = (): void => {
  lamp = "lit";
};

testModel(
  { checkFile: "src/vitest/fixtures/porch.maude", module: "PORCH-CHECK", leftOut: { rules: { "porch-darkens": "a timer darkens it" } } },
  { start, "porch-lights": light },
  () => ({ lamp: [lamp] }),
);
