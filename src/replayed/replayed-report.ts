import { resolve } from "node:path";
import type { ReplayRecord } from "./replay-record.js";

export interface GivenRule {
  label: string;
  file: string;
  line: number;
  statements: string[];
}

export interface GivenFact {
  name: string;
  file: string;
  line: number;
  statements: string[];
}

/** What the models given hold that a test has to cover or explain. */
export interface Given {
  rules: GivenRule[];
  facts: GivenFact[];
}

export interface Reason {
  module: string;
  why: string;
}

export interface Reasoned {
  name: string;
  reasons: Reason[];
}

export interface LeftOutPart extends Reasoned {
  kind: "rule" | "fact";
}

export interface ReplayedReport {
  /** how many rules the given models have */
  rules: number;
  replayed: string[];
  unexplained: GivenRule[];
  /** how many facts the given models have */
  facts: number;
  compared: string[];
  unexplainedFacts: GivenFact[];
  leftOutEverywhere: LeftOutPart[];
  coveredElsewhere: LeftOutPart[];
  forbiddenCalls: Reasoned[];
}

const byName = (left: Reasoned, right: Reasoned): number => left.name.localeCompare(right.name);

const byModule = (left: Reason, right: Reason): number => left.module.localeCompare(right.module) || left.why.localeCompare(right.why);

function reasonedBy(records: ReplayRecord[], kind: keyof ReplayRecord["leftOut"]): Reasoned[] {
  const given = records.flatMap(({ module, leftOut }) => Object.entries(leftOut[kind]).map(([name, why]) => ({ name, module, why })));

  return [...new Set(given.map(({ name }) => name))]
    .map((name) => {
      const own = given.filter((each) => each.name === name).map(({ module, why }) => ({ module, why }));
      const once = new Map(own.map((reason) => [JSON.stringify(reason), reason]));

      return { name, reasons: [...once.values()].sort(byModule) };
    })
    .sort(byName);
}

export function replayedReport({ rules, facts }: Given, allRecords: ReplayRecord[]): ReplayedReport {
  const givenFiles = new Set([...rules, ...facts].map(({ file }) => resolve(file)));
  const records = allRecords.filter(({ files }) => files.some((file) => givenFiles.has(file)));
  const labels = new Set(rules.map(({ label }) => label));
  const factNames = new Set(facts.map(({ name }) => name));
  const replayed = new Set(records.flatMap((record) => record.replayed).filter((label) => labels.has(label)));
  const compared = new Set(records.flatMap((record) => record.facts).filter((fact) => factNames.has(fact)));
  const leftRules = reasonedBy(records, "rules").filter(({ name }) => labels.has(name));
  const leftFacts = reasonedBy(records, "facts").filter(({ name }) => factNames.has(name));
  const leftParts = [
    ...leftRules.map((part) => ({ kind: "rule" as const, ...part, covered: replayed.has(part.name) })),
    ...leftFacts.map((part) => ({ kind: "fact" as const, ...part, covered: compared.has(part.name) })),
  ].sort(byName);
  const partsCovered = (wanted: boolean): LeftOutPart[] => leftParts.filter(({ covered }) => covered === wanted).map(({ kind, name, reasons }) => ({ kind, name, reasons }));
  const explainedRules = new Set(leftRules.map(({ name }) => name));
  const explainedFacts = new Set(leftFacts.map(({ name }) => name));

  return {
    rules: rules.length,
    replayed: [...replayed].sort(),
    unexplained: rules.filter(({ label }) => !replayed.has(label) && !explainedRules.has(label)),
    facts: facts.length,
    compared: [...compared].sort(),
    unexplainedFacts: facts.filter(({ name }) => !compared.has(name) && !explainedFacts.has(name)),
    leftOutEverywhere: partsCovered(false),
    coveredElsewhere: partsCovered(true),
    forbiddenCalls: reasonedBy(records, "forbiddenCalls").filter(({ name }) => labels.has(name)),
  };
}
