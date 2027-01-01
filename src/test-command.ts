import { spawnSync } from "node:child_process";
import { enforce } from "./enforce.js";

const TEST_COMMAND_MS = 10 * 60 * 1000;

export function runTestCommand(command: string[], environment: NodeJS.ProcessEnv): { passed: boolean; output: string } {
  const [program = "", ...parameters] = command;
  const run = spawnSync(program, parameters, { env: environment, encoding: "utf8", timeout: TEST_COMMAND_MS, maxBuffer: 1 << 28 });

  enforce((run.error as NodeJS.ErrnoException | undefined)?.code !== "ENOENT", `The test command did not start: ${run.error?.message}`);

  return { passed: run.status === 0, output: `${run.stdout}\n${run.stderr}`.trim() };
}
