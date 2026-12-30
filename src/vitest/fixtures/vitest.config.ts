import { fileURLToPath } from "node:url";
import { defineConfig, mergeConfig } from "vitest/config";
import base from "../../../vitest.config.js";

/** The case files fail on purpose, so only the child run of run-cases.ts picks them up. */
export default mergeConfig(
  base,
  defineConfig({
    test: {
      root: fileURLToPath(new URL("../../..", import.meta.url)),
      include: ["src/vitest/fixtures/*.case.ts"],
      reporters: [fileURLToPath(new URL("report.ts", import.meta.url))],
    },
  }),
);
