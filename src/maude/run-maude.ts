import { spawnSync } from "node:child_process";
import { basename, delimiter, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { enforce } from "../enforce.js";

export interface MaudeAnswers {
  answers: string[];
  complaints: string[];
}

const ANSWER_SEPARATOR = /^==========================================$/m;

export const maudeBinary = (): string => process.env.MAUDE ?? "maude";

/** The kernel this command was installed with: Maude looks here, so a model anywhere can say load spec-proof.maude. */
export const KERNEL_FOLDER = fileURLToPath(new URL("../../kernel", import.meta.url));

const libraryPath = (): string => [KERNEL_FOLDER, process.env.MAUDE_LIB].filter(Boolean).join(delimiter);

/** Loads one file in its own folder (Maude finds files by PWD, not by the working directory), asks the commands in order, and gives back one answer per command with what Maude complained about. */
export function runMaude(file: string, commands: string[]): MaudeAnswers {
  const path = resolve(file);
  const run = spawnSync(maudeBinary(), ["-no-banner", "-no-wrap", basename(path)], {
    cwd: dirname(path),
    env: { ...process.env, PWD: dirname(path), MAUDE_LIB: libraryPath() },
    input: [...commands, "quit"].join("\n"),
    encoding: "utf8",
    maxBuffer: 1 << 28,
    timeout: Number(process.env.SPEC_PROOF_MAUDE_TIMEOUT_MS ?? 120_000) || undefined,
  });

  enforce(run.signal !== "SIGTERM", `Maude did not finish ${basename(path)} in time: the model's world may grow without bound`);
  enforce(!run.error, `Maude did not start (${maudeBinary()}): set MAUDE to the binary`);

  return {
    answers: run.stdout.split(ANSWER_SEPARATOR).slice(1).map((answer) => answer.replace(/\nBye\.\s*$/, "").trim()),
    complaints: `${run.stdout}\n${run.stderr}`.split("\n").filter((line) => /^(Warning|Advisory):/.test(line)),
  };
}
