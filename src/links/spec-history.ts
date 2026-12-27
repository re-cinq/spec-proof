import { spawnSync } from "node:child_process";
import { basename, dirname, resolve } from "node:path";
import { enforce } from "../enforce.js";

/** One changed range of a spec between a commit and now, in lines counted from 1; a side with count 0 sits after the line before `start`. */
export interface Hunk {
  oldStart: number;
  oldCount: number;
  newStart: number;
  newCount: number;
}

export interface SpecHistory {
  /** the spec as it read at the commit, one string per line */
  oldLines: string[];
  hunks: Hunk[];
}

const HUNK_HEADER = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/;
const WHOLE_FILE = 512 * 1024 * 1024;

const git = (folder: string, args: string[]) => spawnSync("git", args, { cwd: folder, encoding: "utf8", maxBuffer: WHOLE_FILE });

export function hunksOf(diff: string): Hunk[] {
  return diff.split("\n").flatMap((line) => {
    const [, oldStart = "", oldCount, newStart = "", newCount] = HUNK_HEADER.exec(line) ?? [];

    return oldStart === "" ? [] : [{ oldStart: Number(oldStart), oldCount: Number(oldCount ?? 1), newStart: Number(newStart), newCount: Number(newCount ?? 1) }];
  });
}

/**
 * The spec as it read at a commit and what changed since. Null when the answer is not in git: the spec is outside a repository,
 * or did not exist at the commit. A commit the repository does not know is an error.
 */
export function specHistory(specFile: string, ref: string): SpecHistory | null {
  const folder = dirname(resolve(specFile));
  const path = `./${basename(specFile)}`;

  if (git(folder, ["rev-parse", "--is-inside-work-tree"]).status !== 0) return null;
  enforce(!ref.startsWith("-") && git(folder, ["rev-parse", "--verify", "--quiet", `${ref}^{commit}`]).status === 0, `no such commit: ${ref}`);

  const old = git(folder, ["show", `${ref}:${path}`]);

  if (old.status !== 0) return null;
  const diff = git(folder, ["diff", "-U0", "--no-color", "--no-ext-diff", ref, "--", path]);

  enforce(diff.status === 0, `git diff failed for ${specFile}: ${diff.stderr}`);

  return { oldLines: old.stdout.split("\n"), hunks: hunksOf(diff.stdout) };
}
