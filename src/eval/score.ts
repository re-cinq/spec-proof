import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { checkSpec, type Report, type Verdict } from "../check/check-spec.js";
import { anchorHash } from "../links/anchor-hash.js";
import { linkSpec, linkSpecs } from "../links/link-spec.js";
import { lintFiles } from "../lint/lint.js";
import { ORIGINAL, type Pair } from "./corpus.js";
import type { WorkFolder } from "./assemble.js";

export interface ScoredFinding {
  verdict: Verdict;
  subject: string;
  /** the spec lines the finding is about, as the hashes of their words */
  hashes: string[];
}

export interface Score {
  pair: string;
  variant: string;
  /** Maude loads the model, the linter and the links have nothing to fix, and the check ends */
  valid: boolean;
  /** every rule fires somewhere and nothing is skipped beyond what the pair allows */
  notEmpty: boolean;
  /** a mutant's changed statement carries a finding; null for the original */
  found: boolean | null;
  /** findings that neither the pair's known list nor the mutant explains */
  falseAlarms: ScoredFinding[];
  findings: ScoredFinding[];
  statements: number;
  skipped: number;
  states: number;
  problems: string[];
}

const FINDING: Verdict[] = ["fails", "conflict", "breaks", "hole", "unneeded"];
const hashes = (words: string[]): string[] => words.flatMap((each) => anchorHash(each) ?? []);
const meets = (left: string[], right: string[]): boolean => left.some((each) => right.includes(each));

/** The model files of one spec folder: every Maude file but its check file. */
const modelsIn = (folder: string): string[] =>
  readdirSync(folder)
    .filter((file) => file.endsWith(".maude") && file !== "check.maude")
    .map((file) => join(folder, file));

const statesSpec = (file: string): boolean => /^\*\*\* @spec /m.test(readFileSync(file, "utf8"));

function checked(work: WorkFolder): { report: Report | null; problem: string | null } {
  try {
    return { report: checkSpec({ checkFile: work.check, module: work.module }), problem: null };
  } catch (error) {
    return { report: null, problem: `check: ${error instanceof Error ? error.message.split("\n")[0] : String(error)}` };
  }
}

/** Scores one converted variant with the tools alone: no person and no model reads the result. */
export function score(pair: Pair, variant: string, work: WorkFolder): Score {
  const empty: Score = { pair: pair.name, variant, valid: false, notEmpty: false, found: variant === ORIGINAL ? null : false, falseAlarms: [], findings: [], statements: 0, skipped: 0, states: 0, problems: [] };

  if (!existsSync(work.model) || !existsSync(work.check)) {
    return { ...empty, problems: ["the converter wrote no spec.maude or no check.maude"] };
  }
  const models = readdirSync(join(work.folder, "specs")).flatMap((spec) => modelsIn(join(work.folder, "specs", spec)));
  const kernel = readdirSync(join(work.folder, "kernel")).map((file) => join(work.folder, "kernel", file));
  const lint = lintFiles([...kernel, ...models, work.check], work.check).map(({ file, line, rule }) => `lint: ${file}:${line} ${rule}`);
  const linked = models.filter(statesSpec).map((model) => linkSpec(model));
  const parts = modelsIn(work.taskFolder).filter(statesSpec);
  const own = linkSpecs(parts.length === 0 ? [work.model] : parts);
  const links = [
    ...own.problems.map(({ file, line, rule }) => `links: ${file}:${line} ${rule}`),
    ...(own.unclaimed ?? []).map(({ file, statements }) => `links: ${file} ${statements} statements in sections no part claims`),
  ];
  const { report, problem } = lint.some((each) => each.endsWith(" maude")) ? { report: null, problem: "check: not run, Maude does not load the model cleanly" } : checked(work);
  const hashOf = new Map(linked.flatMap((each) => each.links).map(({ statement, spec }) => [statement, spec.hash]));
  const findings = (report?.judgements ?? [])
    .filter(({ verdict }) => FINDING.includes(verdict))
    .map(({ verdict, subject, statements }): ScoredFinding => ({ verdict, subject, hashes: statements.flatMap((statement) => hashOf.get(statement) ?? []) }));
  const mutant = pair.mutants.find(({ name }) => name === variant);
  const expected = hashes(mutant?.expect ?? []);
  const explained = [...pair.known.map(hashes), ...(mutant ? [expected, hashes(mutant.also ?? [])] : [])];
  const dead = (report?.judgements ?? []).filter(({ verdict }) => verdict === "dead").map(({ subject }) => `dead rule: ${subject}`);
  const extraSkips = own.skipped.filter((hash) => !hashes(pair.allowedSkips).includes(hash)).map((hash) => `skipped beyond what is allowed: @${hash}`);

  return {
    ...empty,
    valid: lint.length + links.length === 0 && report !== null,
    notEmpty: report !== null && dead.length + extraSkips.length === 0,
    found: mutant ? findings.some((finding) => meets(finding.hashes, expected)) : null,
    falseAlarms: findings.filter((finding) => !explained.some((entry) => meets(finding.hashes, entry))),
    findings,
    statements: own.links.length,
    skipped: own.skipped.length,
    states: Math.max(0, ...(report?.walked ?? []).map(({ states }) => states)),
    problems: [...lint, ...links, ...(problem ? [problem] : []), ...dead, ...extraSkips],
  };
}
