import { testModel } from "@re-cinq/spec-proof/vitest";

let stage = "";

const move = (from: string, to: string) => (): void => {
  stage = stage === from ? to : stage;
};

testModel(
  { checkFile: "src/vitest/fixtures/two-ways.maude", module: "TWO-WAYS-CHECK", leftOut: { rules: { "carrier-readies": "the carrier is another program" } } },
  {
    start: (parcel: string[]): void => {
      stage = parcel[0] ?? "";
    },
    "person-packs": move("outside", "packing"),
    "person-readies": move("packing", "ready"),
    "parcel-is-sent": (): void => undefined,
  },
  () => ({ parcel: [stage] }),
);
