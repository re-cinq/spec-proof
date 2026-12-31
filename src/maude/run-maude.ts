import { spawnSync, type SpawnSyncOptions } from "node:child_process";
import { closeSync, openSync, readSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, delimiter, dirname, join, resolve } from "node:path";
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

const CHUNK_BYTES = 1 << 20;
const ARC = /^arc \d+ ===> state \d+ /;
/** One arc lists every rule that makes that step, so each rule on the line counts. */
const RULE_ON_ARC = /\(c?rl \[([a-z][a-z0-9-]*)\] : /g;

function spawnMaude(path: string, commands: string[], stdio: SpawnSyncOptions["stdio"]) {
  const run = spawnSync(maudeBinary(), ["-no-banner", "-no-wrap", basename(path)], {
    cwd: dirname(path),
    env: { ...process.env, PWD: dirname(path), MAUDE_LIB: libraryPath() },
    input: [...commands, "quit"].join("\n"),
    encoding: "utf8",
    maxBuffer: 1 << 28,
    stdio,
    timeout: Number(process.env.SPEC_PROOF_MAUDE_TIMEOUT_MS ?? 120_000) || undefined,
  });

  enforce(run.signal !== "SIGTERM", `Maude did not finish ${basename(path)} in time: the model's world may grow without bound`);
  enforce(!run.error, `Maude did not start (${maudeBinary()}): set MAUDE to the binary`);
  enforce(run.status === 0, `Maude stopped before it answered everything asked of ${basename(path)}: an equation of the model may never stop unfolding`);

  return run;
}

/** Whether the interpreter can be started at all, so a test run can skip what needs it. */
export const maudeAvailable = (): boolean => !spawnSync(maudeBinary(), ["--version"], { encoding: "utf8" }).error;

/** What Maude answered a reduce with: the term on its result line, without the echoed command, which may itself hold the word result. */
export function resultOf(answer: string): string {
  return /^result [^:\n]*: ([\s\S]*)$/m.exec(answer)?.[1] ?? "";
}

/** Loads one file in its own folder (Maude finds files by PWD, not by the working directory), asks the commands in order, and gives back one answer per command with what Maude complained about. */
export function runMaude(file: string, commands: string[]): MaudeAnswers {
  const run = spawnMaude(resolve(file), commands, undefined);

  return {
    answers: run.stdout.split(ANSWER_SEPARATOR).slice(1).map((answer) => answer.replace(/\nBye\.\s*$/, "").trim()),
    complaints: `${run.stdout}\n${run.stderr}`.split("\n").filter((line) => /^(Warning|Advisory):/.test(line)),
  };
}

/** Runs the commands with Maude's output going to a temporary file, and hands every line of it to the callback as it is read back, so output of any size is never held whole. */
export function streamMaudeLines(file: string, commands: string[], onLine: (line: string) => void): void {
  const outputPath = join(tmpdir(), `spec-proof-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}.out`);
  const buffer = Buffer.alloc(CHUNK_BYTES);
  let rest = "";

  try {
    const outputFd = openSync(outputPath, "w");

    try {
      spawnMaude(resolve(file), commands, ["pipe", outputFd, "pipe"]);
    } finally {
      closeSync(outputFd);
    }
    const readFd = openSync(outputPath, "r");

    try {
      for (let bytes = readSync(readFd, buffer, 0, CHUNK_BYTES, null); bytes > 0; bytes = readSync(readFd, buffer, 0, CHUNK_BYTES, null)) {
        const lines = (rest + buffer.toString("utf8", 0, bytes)).split("\n");

        rest = lines.pop() ?? "";
        lines.forEach(onLine);
      }
      onLine(rest);
    } finally {
      closeSync(readFd);
    }
  } finally {
    rmSync(outputPath, { force: true });
  }
}

/** The labels of the rules on some arc of the graph of every state reached from the start. */
export function ruleLabelsOnArcs(file: string, module: string, start: string): Set<string> {
  const labels = new Set<string>();

  streamMaudeLines(
    file,
    [`select ${module} .`, `search { start("${start}") } =>* { S:Soup } such that false .`, "show search graph ."],
    (line) => {
      if (ARC.test(line)) {
        [...line.matchAll(RULE_ON_ARC)].forEach(([, label = ""]) => labels.add(label));
      }
    },
  );

  return labels;
}
