import { dirname, resolve } from "node:path";
import { enforce } from "../enforce.js";
import { includedModules } from "./included-modules.js";
import { enforceImportsCurrent } from "../imports/fetch-imports.js";
import { equationsOf, rulesOf, statementsOf } from "../lint/declarations.js";
import { loadedSources } from "../maude/loaded-sources.js";
import { resultOf, ruleLabelsOnArcs, runMaude, streamMaudeLines } from "../maude/run-maude.js";
import { tellStory } from "../story/tell-story.js";

export type Pass = "scenarios" | "rules" | "agreement" | "holes" | "amendments" | "promises";
export type Verdict = "ok" | "fails" | "conflict" | "amends" | "breaks" | "hole" | "needed" | "unneeded" | "dead";

export interface Judgement {
  pass: Pass;
  verdict: Verdict;
  subject: string;
  /** the statements the judgement is about, by name: what a link turns into lines of a spec */
  statements: string[];
  detail?: string;
  by?: string;
  start?: string;
  path?: string[];
  reaches?: string;
  story?: string[];
}

export interface Report {
  checked: string;
  module: string;
  walked: Array<{ start: string; states: number }>;
  judgements: Judgement[];
  toSettle: number;
}

export interface CheckRequest {
  checkFile: string;
  module: string;
}

interface Hit {
  start: string;
  statement: string;
  path: string[];
  reaches: string;
}

interface Conflict {
  what: string;
  property: string;
  subject: string;
  statements: string[];
}

const SETTLED: Verdict[] = ["ok", "amends", "needed"];
const AGREEMENT = "agreement";

export const namesIn = (lefts: string[], operator: string): string[] => [
  ...new Set(lefts.flatMap((left) => new RegExp(`^${operator}\\("([^"]+)"`).exec(left)?.[1] ?? [])),
];

const isTrue = (answer: string | undefined): boolean => /^result Bool: true$/m.test(answer ?? "");

const conflictsIn = (answer: string): Conflict[] =>
  [...answer.matchAll(/conflict\("([^"]*)", "([^"]*)", "([^"]*)", "([^"]*)", "([^"]*)"\)/g)].map(
    ([, what = "", property = "", subject = "", first = "", second = ""]) => ({
      what,
      property,
      subject,
      statements: [...new Set([first, second])],
    }),
  );

const labelsIn = (answer: string | undefined): string[] => [...resultOf(answer ?? "").matchAll(/'([a-z][a-z0-9-]*)/g)].map(([, label = ""]) => label);

const conflictSearch = (module: string, start: string): string =>
  `search { start("${start}") } =>* { S:Soup } such that C:Conflicts := conflictsAt('${module}, S:Soup) /\\ C:Conflicts =/= noConflicts .`;

const CONFLICTS_BINDING = "C:Conflicts --> ";

/** The distinct conflict terms of the states reached from one start: only those lines are kept, since a search that finds a conflict in every state prints every state. */
function conflictTermsFrom(checkFile: string, module: string, start: string): string[] {
  const terms = new Set<string>();

  streamMaudeLines(checkFile, [`select ${module} .`, conflictSearch(module, start)], (line) => {
    if (line.startsWith(CONFLICTS_BINDING)) {
      terms.add(line.slice(CONFLICTS_BINDING.length));
    }
  });

  return [...terms];
}

const conflictLine = ({ what, property, subject, statements }: Conflict): string =>
  `${what} for ${property} of ${subject}: ${statements.join(" against ")}`;

function stuckTrace(answer: string): Pick<Judgement, "path" | "reaches"> {
  const steps = [...answer.matchAll(/\{\{([^{}]*)\}, ('[\w-]+|deadlock)\}/g)].map(([, state = "", rule = ""]) => ({
    state,
    rule: rule.replace("'", ""),
  }));

  return { path: steps.map(({ rule }) => rule), reaches: steps.at(-1)?.state };
}

/** Checks one spec's model against the specs it includes: its examples, what the specs say about shared subjects, every statement in every reachable state, the amendments it declares, and what it promises. */
export function checkSpec({ checkFile, module }: CheckRequest): Report {
  enforceImportsCurrent(dirname(resolve(checkFile)));
  const ask = (commands: string[]): string[] => runMaude(checkFile, [`select ${module} .`, ...commands]).answers;
  const everyLoaded = statementsOf(loadedSources(checkFile));
  const included = includedModules(everyLoaded, module);
  const loaded = everyLoaded.filter((statement) => statement.module !== null && included.has(statement.module));
  const equations = equationsOf(loaded);
  const ownRules = new Set(
    rulesOf(loaded.filter(({ file }) => dirname(resolve(file)) === dirname(resolve(checkFile)))).flatMap(({ label }) => label ?? []),
  );
  const lefts = equations.map(({ left }) => left);
  const amendedBy = new Map(
    equations.flatMap(({ left, right }): Array<[string, string]> => {
      const statement = /^amendedBy\("([^"]+)"\)$/.exec(left)?.[1];

      return statement ? [[statement, right.replace(/^"|"$/g, "")]] : [];
    }),
  );
  const starts = namesIn(lefts, "start");
  const statements = namesIn(lefts, "holds").filter((statement) => statement !== AGREEMENT);
  const scenarios = namesIn(lefts, "scenario");
  const promises = namesIn(lefts, "promise");
  const checked = /^result String: "(.*)"$/m.exec(ask(["red checked ."])[0] ?? "")?.[1];

  enforce(checked, `${module} does not say which spec it checks: add eq checked = "<spec>" .`);
  enforce(starts.length > 0, `${module} states no start("<name>") to search from`);

  const own = (statement: string): boolean => statement.startsWith(`${checked}:`);
  const searchFor = (start: string, standing: string[], extra: string): string => {
    const allHold = ["true", ...standing.map((statement) => `holds("${statement}", S:Soup)`)].join(" and ");

    return `search [1] { ${extra} start("${start}") } =>* { S:Soup } such that (${allHold}) = false .`;
  };

  function sweep(start: string, wanted: string[], extra = ""): { hits: Hit[]; states: number } {
    const hits: Hit[] = [];
    let standing = wanted;
    let states = 0;

    do {
      const search = searchFor(start, standing, extra);
      const [found = ""] = ask([search]);
      const state = /Solution 1 \(state (\d+)\)/.exec(found)?.[1];
      const reaches = /^S:Soup --> (.*)$/m.exec(found)?.[1];

      states = Math.max(states, Number(/states: (\d+)/.exec(found)?.[1] ?? 0));
      if (state === undefined || reaches === undefined) {
        break;
      }
      const [labels = ""] = ask([search, `show path labels ${state} .`]);
      const path = labels.split("\n").map((line) => line.trim()).filter((line) => /^[a-z][a-z0-9-]*$/.test(line));
      const verdicts = ask(standing.map((statement) => `red holds("${statement}", ${reaches}) .`));
      const brokenHere = standing.filter((_, index) => !isTrue(verdicts[index]));

      enforce(brokenHere.length > 0, `Maude found a broken state for ${start} but no statement fails in it:\n${found}`);
      hits.push(...brokenHere.map((statement) => ({ start, statement, path, reaches })));
      standing = standing.filter((statement) => !brokenHere.includes(statement));
    } while (standing.length > 0);

    return { hits, states };
  }

  const scenarioAnswers = ask(scenarios.map((name) => `red scenario("${name}") .`));
  const scenarioJudgements = scenarios.map(
    (subject, index): Judgement => ({ pass: "scenarios", verdict: isTrue(scenarioAnswers[index]) ? "ok" : "fails", subject, statements: [subject] }),
  );

  const allLabels = labelsIn(ask([`red labelsOf(getRls(upModule('${module}, true))) .`])[0]);
  const firedFrom = starts.map((start) => ruleLabelsOnArcs(checkFile, module, start));
  const firesSomewhere = (subject: string): boolean => firedFrom.some((fired) => fired.has(subject));
  /** A rule of an older spec is proven live by that spec's own check: here it is only judged where it fires. */
  const ruleJudgements = allLabels
    .filter((subject) => ownRules.has(subject) || firesSomewhere(subject))
    .map(
      (subject): Judgement =>
        firesSomewhere(subject)
          ? { pass: "rules", verdict: "ok", subject, statements: [] }
          : { pass: "rules", verdict: "dead", subject, statements: [], detail: "fires in no state the model reaches" },
    );

  const foundTerms = starts.map((start) => conflictTermsFrom(checkFile, module, start));
  const inKernelOrder = ask(foundTerms.filter((terms) => terms.length > 0).map((terms) => `red ${terms.join(" || ")} .`));
  const conflicts = new Map(
    inKernelOrder
      .map(resultOf)
      .flatMap(conflictsIn)
      .map((conflict): [string, Conflict] => [conflictLine(conflict), conflict]),
  );
  const agreementJudgements = [...conflicts].map(([subject, { statements: sides }]): Judgement => {
    const amender = sides.find((side) => sides.some((other) => amendedBy.get(other) === side));

    return amender
      ? { pass: "agreement", verdict: "amends", subject, statements: sides, by: amender }
      : { pass: "agreement", verdict: "conflict", subject, statements: sides };
  });

  const swept = starts.map((start) => ({ start, ...sweep(start, statements) }));
  const hits = swept.flatMap((walk) => walk.hits);
  const holeJudgements = statements.map((subject): Judgement => {
    const hit = hits.find(({ statement }) => statement === subject);

    if (!hit) {
      return { pass: "holes", verdict: "ok", subject, statements: [subject] };
    }
    const by = amendedBy.get(subject);
    const verdict: Verdict = own(subject) ? "hole" : by ? "amends" : "breaks";
    const story = tellStory({ checkFile, module, start: hit.start, statement: subject });

    return { pass: "holes", verdict, subject, statements: by ? [subject, by] : [subject], ...(by ? { by } : {}), start: hit.start, path: hit.path, reaches: hit.reaches, story };
  });

  const broken = new Set(hits.map(({ start, statement }) => `${start} ${statement}`));
  const amendmentJudgements = [...amendedBy]
    .filter(([, amender]) => own(amender))
    .map(([subject, by]): Judgement => {
      const said = [...conflicts.values()].some(({ statements: sides }) => sides.includes(subject) && sides.includes(by));

      if (said) {
        return { pass: "amendments", verdict: "needed", subject, statements: [subject, by], by, detail: "as written it disagrees with what the spec says" };
      }
      const [hit] = starts.flatMap(
        (start) =>
          sweep(
            start,
            statements.filter((statement) => own(statement) && !broken.has(`${start} ${statement}`)),
            `without("${subject}")`,
          ).hits,
      );

      return hit
        ? { pass: "amendments", verdict: "needed", subject, statements: [subject, by], by, detail: `as written it breaks ${hit.statement}`, start: hit.start, path: hit.path, reaches: hit.reaches }
        : { pass: "amendments", verdict: "unneeded", subject, statements: [subject, by], by, detail: "nothing changes when it is left as written" };
    });

  const promised = starts.flatMap((start) => promises.map((subject) => ({ start, subject })));
  const promiseAnswers = ask(promised.map(({ start, subject }) => `red modelCheck({ start("${start}") }, promise("${subject}")) .`));
  const promiseJudgements = promised.map(({ start, subject }, index): Judgement => {
    const answer = promiseAnswers[index] ?? "";

    if (isTrue(answer)) {
      return { pass: "promises", verdict: "ok", subject, statements: [subject], start };
    }
    return /counterexample/.test(answer)
      ? { pass: "promises", verdict: "hole", subject, statements: [subject], start, ...stuckTrace(answer) }
      : { pass: "promises", verdict: "fails", subject, statements: [subject], start, detail: answer.split("\n").at(-1) ?? "" };
  });

  const judgements = [...scenarioJudgements, ...ruleJudgements, ...agreementJudgements, ...holeJudgements, ...amendmentJudgements, ...promiseJudgements];

  return {
    checked,
    module,
    walked: swept.map(({ start, states }) => ({ start, states })),
    judgements,
    toSettle: judgements.filter(({ verdict }) => !SETTLED.includes(verdict)).length,
  };
}
