import type { RunResult } from "./run.js";

const share = (part: number, whole: number): string => (whole === 0 ? "n/a" : `${Math.round((100 * part) / whole)}% (${part} of ${whole})`);
const median = (values: number[]): number | null => [...values].sort((left, right) => left - right)[Math.floor(values.length / 2)] ?? null;
const verdictsOf = (result: RunResult): string => result.findings.flatMap(({ verdict, hashes }) => hashes.map((hash) => `${verdict} ${hash}`)).sort().join(", ");

/** The results of a set of runs as the Markdown report: the five scores, the cost, and each run that fell short. */
export function summary(results: RunResult[]): string[] {
  const valid = results.filter((result) => result.valid);
  const mutants = results.filter((result) => result.found !== null);
  const originals = results.filter((result) => result.found === null);
  const groups = new Map<string, RunResult[]>();

  for (const result of results) {
    const key = `${result.pair}/${result.variant} on ${result.model}`;

    groups.set(key, [...(groups.get(key) ?? []), result]);
  }
  const repeated = [...groups.values()].filter((group) => group.length > 1);
  const stable = repeated.filter((group) => new Set(group.map(verdictsOf)).size === 1);
  const alarms = originals.reduce((sum, result) => sum + result.falseAlarms.length, 0);
  const tokens = results.flatMap(({ tokens: used }) => used ?? []);
  const minutes = results.map(({ minutes: spent }) => spent);

  return [
    "| Score | Result |",
    "|---|---|",
    `| Valid | ${share(valid.length, results.length)} |`,
    `| Not empty | ${share(valid.filter((result) => result.notEmpty).length, valid.length)} |`,
    `| Found | ${share(mutants.filter((result) => result.found).length, mutants.length)} |`,
    `| False alarms per original run | ${originals.length === 0 ? "n/a" : (alarms / originals.length).toFixed(2)} |`,
    `| Stable | ${share(stable.length, repeated.length)} |`,
    `| Tokens per run, median and worst | ${median(tokens) ?? "n/a"}, ${tokens.length > 0 ? Math.max(...tokens) : "n/a"} |`,
    `| Minutes per run, median and worst | ${median(minutes) ?? "n/a"}, ${minutes.length > 0 ? Math.max(...minutes) : "n/a"} |`,
    "",
    "| Run | Valid | Not empty | Found | False alarms | Problems |",
    "|---|---|---|---|---|---|",
    ...results.map(
      (result) =>
        `| ${result.pair}/${result.variant} #${result.repetition} | ${result.valid ? "yes" : "no"} | ${result.notEmpty ? "yes" : "no"} | ${result.found === null ? "" : result.found ? "yes" : "no"} | ${result.falseAlarms.map(({ verdict, subject }) => `${verdict} ${subject}`).join("; ")} | ${result.problems.slice(0, 3).join("; ")} |`,
    ),
  ];
}
