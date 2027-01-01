import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";
import { inKernel } from "../behavior/steps-of.js";
import { enforce } from "../enforce.js";
import { linkSpecs, type Link } from "../links/link-spec.js";
import { factName, factsDeclared, factSorts, holdsTwoStatements, memberSortsOf, rulesOf } from "../lint/declarations.js";
import { parseMaude, type Statement } from "../lint/parse-maude.js";
import { loadedSources } from "../maude/loaded-sources.js";
import { runTestCommand } from "../test-command.js";
import type { ReplayRecord } from "./replay-record.js";
import { replayedReport, type GivenFact, type GivenRule, type ReplayedReport } from "./replayed-report.js";

export interface ReplayedRun {
  /** the model files whose rules have to be replayed */
  files: string[];
  /** the test command and its arguments, run with no shell */
  command: string[];
}

const statementsCovering = (links: Link[], file: string, covers: (model: Link["model"]) => boolean): string[] =>
  links.filter(({ model }) => model.file === file && covers(model)).map(({ statement }) => statement);

interface ModelFile {
  file: string;
  statements: Statement[];
}

const parsedModel = (file: string): ModelFile => ({ file, statements: parseMaude(file, readFileSync(file, "utf8")).statements });

function givenRules(models: ModelFile[], links: Link[]): GivenRule[] {
  return models.flatMap(({ file, statements }) =>
    rulesOf(statements).flatMap(({ statement, label }) => {
      if (label === null) {
        return [];
      }

      return [{ label, file, line: statement.line, statements: statementsCovering(links, file, ({ rules }) => rules.includes(label)) }];
    }),
  );
}

function givenFacts(models: ModelFile[], links: Link[], sorts: Set<string>): GivenFact[] {
  return models.flatMap(({ file, statements }) =>
    factsDeclared(statements, sorts).map((fact) => ({
      name: factName(fact),
      file,
      line: fact.statement.line,
      statements: statementsCovering(links, file, ({ operators }) => operators.includes(fact.name)),
    })),
  );
}

const placeOf = ({ file, line }: Statement): string => `${relative(process.cwd(), file)}:${line}`;

/** Refuses what the report would miss without a word. */
function enforceReadable(statements: Statement[]): void {
  const crowded = statements.find(holdsTwoStatements);
  const sorts = factSorts(statements);
  const member = statements.find((statement) => memberSortsOf(statement).some((sort) => sorts.has(sort)));

  enforce(crowded === undefined, `${crowded && placeOf(crowded)} holds two statements, and only the first would be read: write one on each line, and end it with " ."`);
  enforce(member === undefined, `${member && placeOf(member)} makes a fact by a membership, and the report knows a fact by the range of its operator: give the operator the range Fact`);
}

/** The statements of the files and of every file they load, without those of the kernel. */
function loadedStatements(files: string[]): Statement[] {
  const loaded = new Set<string>();

  return files.flatMap((file) => loadedSources(file, loaded)).flatMap(({ file, statements }) => (inKernel(file) ? [] : statements));
}

/** A file given twice, by whatever path, counts once. */
const onceEach = (files: string[]): string[] => files.filter((file, index) => files.findIndex((other) => resolve(other) === resolve(file)) === index);

const sharedLabels = (rules: GivenRule[]): string[] => {
  const labels = rules.map(({ label }) => label);

  return [...new Set(labels.filter((label, index) => labels.indexOf(label) !== index))].sort();
};

function recordsOfTests(command: string[]): ReplayRecord[] {
  const folder = mkdtempSync(join(tmpdir(), "spec-proof-records-"));

  try {
    const { passed, output } = runTestCommand(command, { ...process.env, SPEC_PROOF_REPLAYED_TO: folder, SPEC_PROOF_REQUIRED: "1" });

    enforce(passed, `The tests fail, so what they replay means nothing yet:\n${output}`);

    return readdirSync(folder).map((file) => JSON.parse(readFileSync(join(folder, file), "utf8")) as ReplayRecord);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

/** Runs all tests once and holds what they compare against the rules and facts of the given models. */
export function runReplayed({ files, command }: ReplayedRun): ReplayedReport {
  const missing = files.filter((file) => !existsSync(file));

  enforce(missing.length === 0, `no such file: ${missing.join(", ")}`);
  const given = onceEach(files);
  const { links } = linkSpecs(given);
  const models = given.map(parsedModel);
  const rules = givenRules(models, links);

  enforce(rules.length > 0, "The models given have no rules.");
  const shared = sharedLabels(rules);

  enforce(shared.length === 0, `Two rules of the models given share a label, and the report could not tell them apart: ${shared.join(", ")}`);
  enforceReadable(loadedStatements(given));
  const records = recordsOfTests(command);

  enforce(records.length > 0, "The test command ran no testModel that tests rules.");

  const known = loadedStatements([...given, ...records.flatMap((record) => record.files)]);

  enforceReadable(known);

  return replayedReport({ rules, facts: givenFacts(models, links, factSorts(known)) }, records);
}
