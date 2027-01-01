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

/** One rule or one fact, held against the records of the tests that load its file. */
interface Judged<Part> extends Reasoned {
  part: Part;
  kind: LeftOutPart["kind"];
  covered: boolean;
  forbidden: Reason[];
}

function reasonsFor(records: ReplayRecord[], kind: keyof ReplayRecord["leftOut"], name: string): Reason[] {
  const given = records.flatMap(({ module, leftOut }) =>
    Object.entries(leftOut[kind])
      .filter(([left]) => left === name)
      .map(([, why]) => ({ module, why })),
  );

  return [...new Map(given.map((reason) => [JSON.stringify(reason), reason])).values()].sort(byModule);
}

function judge<Part extends { file: string }>(kind: LeftOutPart["kind"], name: string, part: Part, records: ReplayRecord[]): Judged<Part> {
  const own = records.filter(({ files }) => files.includes(resolve(part.file)));
  const covered = own.some((record) => (kind === "rule" ? record.replayed : record.facts).includes(name));
  const forbidden = kind === "rule" ? reasonsFor(own, "forbiddenCalls", name) : [];

  return { part, kind, name, covered, reasons: reasonsFor(own, `${kind}s`, name), forbidden };
}

const coveredNames = <Part>(parts: Judged<Part>[]): string[] => parts.filter(({ covered }) => covered).map(({ name }) => name).sort();

const unexplainedAmong = <Part>(parts: Judged<Part>[]): Part[] => parts.filter(({ covered, reasons }) => !covered && reasons.length === 0).map(({ part }) => part);

export function replayedReport({ rules, facts }: Given, records: ReplayRecord[]): ReplayedReport {
  const judgedRules = rules.map((rule) => judge("rule", rule.label, rule, records));
  const judgedFacts = facts.map((fact) => judge("fact", fact.name, fact, records));
  const leftParts = [...judgedRules, ...judgedFacts].filter(({ reasons }) => reasons.length > 0).sort(byName);
  const partsCovered = (wanted: boolean): LeftOutPart[] => leftParts.filter(({ covered }) => covered === wanted).map(({ kind, name, reasons }) => ({ kind, name, reasons }));

  return {
    rules: rules.length,
    replayed: coveredNames(judgedRules),
    unexplained: unexplainedAmong(judgedRules),
    facts: facts.length,
    compared: coveredNames(judgedFacts),
    unexplainedFacts: unexplainedAmong(judgedFacts),
    leftOutEverywhere: partsCovered(false),
    coveredElsewhere: partsCovered(true),
    forbiddenCalls: judgedRules
      .filter(({ forbidden }) => forbidden.length > 0)
      .map(({ name, forbidden }) => ({ name, reasons: forbidden }))
      .sort(byName),
  };
}
