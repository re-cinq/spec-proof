import { readdirSync, readFileSync } from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import { namesIn } from "../check/check-spec.js";
import { enforce } from "../enforce.js";
import { equationsOf, factName, factsDeclared, factSorts, isWord, operatorsOf, rulesOf, statementsOf, type Operator } from "../lint/declarations.js";
import { enforceImportsCurrent, fetchedCommits } from "../imports/fetch-imports.js";
import { loadedSources } from "../maude/loaded-sources.js";
import { KERNEL_FOLDER, resultOf, runMaude, streamMaudeLines } from "../maude/run-maude.js";
import { didNotLoad } from "./messages.js";
import { parseMetaStep, parseMetaTerm, type MetaStep } from "./meta-term.js";
import { SOUP_SORTS, plainState, plainValue, type PlainState, type PlainValue } from "./plain-value.js";
import { shortestPaths, type Arc } from "./shortest-paths.js";

export interface Model {
  checkFile: string;
  module: string;
}

export interface RuleCall {
  rule: string;
  /** what each variable of the rule stood for, by the name the model gives the variable */
  values: Record<string, PlainValue>;
}

export interface Step {
  start: string;
  given: PlainState;
  path: RuleCall[];
  expected: PlainState;
  told: string;
}

export interface StateReached {
  start: string;
  given: PlainState;
  /** a shortest way from the start to this state */
  path: RuleCall[];
  state: PlainState;
  told: string;
  /** the calls that are steps of the model from this state */
  allowed: RuleCall[];
}

export interface RuleOfModel {
  label: string;
  /** an example of the values the rule offers, from the first step that fires it */
  offers: Record<string, PlainValue>;
  /** every constant the model declares for the sort of a variable, for the variables whose sort has any */
  declared: Record<string, PlainValue[]>;
  /** the left-hand side of the rule as the model writes it */
  left: string;
  where: string;
}

export interface OperatorOfModel {
  name: string;
  domain: string[];
  range: string;
}

export interface Application {
  operator: string;
  args: Array<PlainValue | PlainState>;
  expected: PlainValue | PlainState;
  told: string;
}

export interface ModelSteps {
  module: string;
  rules: RuleOfModel[];
  /** the labels of the rules that no step from any start uses */
  neverFired: string[];
  operators: OperatorOfModel[];
  facts: string[];
  starts: Array<{ name: string; state: PlainState }>;
  steps: Step[];
  states: StateReached[];
}

interface Graph {
  start: string;
  states: Map<number, string>;
  arcs: Arc[];
}

const STATE = /^state (\d+), \S+: (.*)$/;
const ARC = /^arc \d+ ===> state (\d+) /;
const RULE_ON_ARC = /\(c?rl \[([^\]]+)\] : /g;
/** The kernel's sort for what a screen or a service says, which no function of a project returns. */
const SAYINGS = "Sayings";
const MOST_WAYS_TO_FIRE = 1024;

function graphFrom({ checkFile, module }: Model, start: string): Graph {
  const states = new Map<number, string>();
  const arcs: Arc[] = [];
  let from = 0;

  streamMaudeLines(checkFile, [`select ${module} .`, `search { start("${start}") } =>* { S:Soup } such that false .`, "show search graph ."], (line) => {
    const [, state, text] = STATE.exec(line) ?? [];
    const [, to] = ARC.exec(line) ?? [];

    if (state !== undefined && text !== undefined) {
      from = Number(state);
      states.set(from, text);
    }
    if (to !== undefined) {
      const rules = new Set([...line.matchAll(RULE_ON_ARC)].map(([, rule = ""]) => rule));

      arcs.push(...[...rules].map((rule) => ({ from, to: Number(to), rule })));
    }
  });

  return { start, states, arcs };
}

/** Maude carries on past a warning with whatever it could read, so a warning means the model is not the one that was written. */
function enforceLoaded({ checkFile, module }: Model): void {
  const warnings = runMaude(checkFile, [`select ${module} .`]).complaints.filter((line) => line.startsWith("Warning:"));

  enforce(warnings.length === 0, didNotLoad(module, warnings));
}

const labelsOfRules = ({ checkFile, module }: Model): string[] => {
  const { answers } = runMaude(checkFile, [`select ${module} .`, `red labelsOf(getRls(upModule('${module}, true))) .`]);

  return [...resultOf(answers[0] ?? "").matchAll(/'([a-z][a-z0-9-]*)/g)].map(([, label = ""]) => label);
};

function plainStates({ checkFile, module }: Model, graph: Graph): Map<number, PlainState> {
  const numbers = [...graph.states.keys()];
  const { answers, complaints } = runMaude(checkFile, [`select ${module} .`, ...numbers.map((state) => `red upTerm(${graph.states.get(state)}) .`)]);

  enforce(numbers.length > 0 && answers.length === numbers.length, didNotLoad(module, complaints));

  return new Map(numbers.map((state, index) => [state, plainState(parseMetaTerm(resultOf(answers[index] ?? "")))]));
}

const keyOf = ({ from, to, rule }: Arc): string => `${from} ${rule} ${to}`;

const firingOf = ({ from, rule }: Arc): string => `${from} ${rule}`;

/** Every way metaApply can fire each rule on its state, asked for in ever larger batches until Maude answers failure. */
function waysToFire({ checkFile, module }: Model, graph: Graph): Map<string, MetaStep[]> {
  const firings = [...new Map(graph.arcs.map((arc) => [firingOf(arc), arc])).values()];
  const ways = new Map<string, MetaStep[]>(firings.map((firing) => [firingOf(firing), []]));
  let open = firings;

  for (let first = 0, size = 2; open.length > 0; first += size, size = Math.min(size * 2, MOST_WAYS_TO_FIRE + 1 - first)) {
    enforce(first <= MOST_WAYS_TO_FIRE, `The rule ${open[0]?.rule} fires on one state in more than ${MOST_WAYS_TO_FIRE} ways, too many to list`);
    const commands = open.flatMap(({ from, rule }) =>
      Array.from({ length: size }, (_, offset) => `red metaApply(upModule('${module}, false), upTerm(${graph.states.get(from)}), '${rule}, none, ${first + offset}) .`),
    );
    const { answers, complaints } = runMaude(checkFile, [`select ${module} .`, ...commands]);
    const results = answers.map(resultOf);

    enforce(results.length === commands.length && results.every(Boolean), didNotLoad(module, complaints));
    open = open.filter((firing, position) => {
      const batch = results.slice(position * size, (position + 1) * size).map(parseMetaStep);

      ways.get(firingOf(firing))?.push(...batch.filter((way) => way !== null));

      return batch.every((way) => way !== null);
    });
  }

  return ways;
}

/** Each state of the graph as the meta-level of metaApply spells it, so that equal terms are equal text. */
function metaStates({ checkFile, module }: Model, graph: Graph): Map<number, string> {
  const numbers = [...graph.states.keys()];
  const { answers, complaints } = runMaude(checkFile, [
    `select ${module} .`,
    ...numbers.map((state) => `red getTerm(metaReduce(upModule('${module}, false), upTerm(${graph.states.get(state)}))) .`),
  ]);

  enforce(answers.length === numbers.length, didNotLoad(module, complaints));

  return new Map(numbers.map((state, index) => [state, JSON.stringify(parseMetaTerm(resultOf(answers[index] ?? "")))]));
}

const visibleValues = ({ bindings }: MetaStep): MetaStep["bindings"] => bindings.filter(({ sort }) => !SOUP_SORTS.includes(sort));

/** The sort of each variable a rule's calls give a value for, by the label of the rule. */
type VariableSorts = Map<string, Record<string, string>>;

const sortsIn = (ways: Map<string, MetaStep[]>, graph: Graph): VariableSorts =>
  new Map(
    graph.arcs.map((arc) => [
      arc.rule,
      Object.fromEntries((ways.get(firingOf(arc)) ?? []).flatMap(visibleValues).map(({ variable, sort }) => [variable, sort])),
    ]),
  );

/** The distinct calls behind every arc: one for each set of values that makes the rule reach the arc's own next state. */
function callsOnArcs(model: Model, graph: Graph): { calls: Map<string, RuleCall[]>; sorts: VariableSorts } {
  const ways = waysToFire(model, graph);
  const targets = metaStates(model, graph);
  const calls = new Map(
    graph.arcs.map((arc) => {
      const reaching = (ways.get(firingOf(arc)) ?? []).filter(({ state }) => JSON.stringify(state) === targets.get(arc.to));
      const distinct = new Map(reaching.map(visibleValues).map((bindings) => [JSON.stringify(bindings), bindings]));
      const calls = [...distinct.values()].map((bindings) => ({
        rule: arc.rule,
        values: Object.fromEntries(bindings.map(({ variable, value }) => [variable, plainValue(value)])),
      }));

      enforce(calls.length > 0, `Maude found no way for the rule ${arc.rule} to make the step the search graph shows`);

      return [keyOf(arc), calls] as const;
    }),
  );

  return { calls, sorts: sortsIn(ways, graph) };
}

const shown = (value: PlainValue): string => (typeof value === "string" ? value : JSON.stringify(value));

export const toldCall = ({ rule, values }: RuleCall): string => `${rule}(${Object.values(values).map(shown).join(", ")})`;

function stepsFrom(model: Model, start: string): { steps: Step[]; given: PlainState; states: Map<number, string>; reached: StateReached[]; sorts: VariableSorts } {
  const graph = graphFrom(model, start);
  const plain = plainStates(model, graph);
  const { calls, sorts } = callsOnArcs(model, graph);
  const paths = shortestPaths(graph.arcs);
  const given = plain.get(0) ?? {};
  const callsOf = (arc: Arc): RuleCall[] => calls.get(keyOf(arc)) ?? [];
  const wayTo = (state: number): RuleCall[] => (paths.get(state) ?? []).flatMap((earlier) => callsOf(earlier).slice(0, 1));

  return {
    given,
    sorts,
    states: graph.states,
    reached: [...graph.states.keys()].map((state) => ({
      start,
      given,
      path: wayTo(state),
      state: plain.get(state) ?? {},
      told: wayTo(state).map(toldCall).join(", "),
      allowed: graph.arcs.filter(({ from }) => from === state).flatMap(callsOf),
    })),
    steps: graph.arcs.flatMap((arc) => {
      const before = wayTo(arc.from);

      return callsOf(arc).map((call) => {
        const path = [...before, call];

        return { start, given, path, expected: plain.get(arc.to) ?? {}, told: path.map(toldCall).join(", ") };
      });
    }),
  };
}

const LEFT_OF_RULE = /^c?rl\s+(?:\[[^\]]*\]\s+:)?\s*([\s\S]+?)\s*=>/;

const leftOf = (text: string): string => LEFT_OF_RULE.exec(text)?.[1] ?? "";

const KERNEL_FILES = readdirSync(KERNEL_FOLDER);

const modulesIn = (file: string): string => [...readFileSync(file, "utf8").matchAll(/^\s*f?mod\s+(\S+)\s+is\b/gm)].map(([, name]) => name).join(" ");

/** A project may keep its own copy of the kernel: a file that has a kernel file's name and declares that file's modules. */
const inKernelCopy = (file: string): boolean =>
  KERNEL_FILES.includes(basename(file)) && modulesIn(file) === modulesIn(join(KERNEL_FOLDER, basename(file)));

export const inKernel = (file: string): boolean => !relative(KERNEL_FOLDER, resolve(file)).startsWith("..") || inKernelCopy(resolve(file));

const isConstructor = ({ domain, attributes }: Operator): boolean => domain.length === 0 && /\bctor\b/.test(attributes);

/** The constants declared with exactly each sort, in plain values: what a variable of the sort can stand for besides what the steps give it. */
function constantsOf(model: Model, operators: Operator[], sorts: string[]): Map<string, PlainValue[]> {
  const wanted = [...new Set(sorts)].filter((sort) => !SOUP_SORTS.includes(sort));
  const named = wanted.map((sort) => operators.filter((operator) => isConstructor(operator) && operator.range === sort).map(({ name }) => name));
  const metas = named.flat().length === 0 ? [] : reductionsOf(model, named.flat());
  const plain = metas.map((meta) => plainValue(parseMetaTerm(meta)));

  return new Map(wanted.map((sort, index) => [sort, plain.splice(0, named[index]?.length ?? 0)]));
}

/** One reading per model: a reading made before the imports were fetched again is replaced, not kept beside the new one. */
const cache = new Map<string, { fetched: string; declaredFacts: string[]; steps: ModelSteps; operators: Operator[]; stateTexts: string[] }>();

function read(model: Model) {
  enforceImportsCurrent(dirname(resolve(model.checkFile)));
  const key = `${resolve(model.checkFile)} ${model.module}`;
  const fetched = fetchedCommits(dirname(resolve(model.checkFile)));
  const known = cache.get(key);

  if (known?.fetched === fetched) {
    return known;
  }
  enforceLoaded(model);
  const statements = statementsOf(loadedSources(model.checkFile));
  const equations = equationsOf(statements);
  const starts = namesIn(equations.map(({ left }) => left), "start");

  enforce(starts.length > 0, `${model.module} states no start("<name>") to search from`);
  const walked = starts.map((start) => ({ start, ...stepsFrom(model, start) }));
  const steps = walked.flatMap((walk) => walk.steps);
  const places = new Map(rulesOf(statements).map(({ statement, label }) => [label, `${relative(process.cwd(), resolve(statement.file))}, line ${statement.line}`]));
  const lefts = new Map(rulesOf(statements).map(({ statement, label }) => [label, leftOf(statement.text)]));
  const labels = [...new Set(steps.map(({ path }) => path.at(-1)?.rule ?? ""))];
  const operators = operatorsOf(statements).filter(
    ({ statement, name, domain, range, attributes }) =>
      !inKernel(statement.file) && range !== SAYINGS && isWord(name) && domain.length > 0 && !/\bctor\b/.test(attributes) && equations.some(({ left }) => left.startsWith(`${name}(`)),
  );
  const sortOf = (label: string): Record<string, string> => Object.assign({}, ...walked.map(({ sorts }) => sorts.get(label) ?? {})) as Record<string, string>;
  const constants = constantsOf(model, operatorsOf(statements), labels.flatMap((label) => Object.values(sortOf(label))));
  const declaredFacts = factsDeclared(statements.filter(({ file }) => !inKernel(file)), factSorts(statements)).map(factName);
  const fresh = {
    fetched,
    declaredFacts,
    operators: operatorsOf(statements),
    stateTexts: [...new Set(walked.flatMap(({ states }) => [...states.values()]))],
    steps: {
      module: model.module,
      rules: labels.map((label) => ({
        label,
        offers: steps.find(({ path }) => path.at(-1)?.rule === label)?.path.at(-1)?.values ?? {},
        declared: Object.fromEntries(
          Object.entries(sortOf(label))
            .map(([variable, sort]) => [variable, constants.get(sort) ?? []] as const)
            .filter(([, values]) => values.length > 0),
        ),
        left: lefts.get(label) ?? "",
        where: places.get(label) ?? "",
      })),
      operators: operators.map(({ name, domain, range }) => ({ name, domain, range })),
      neverFired: labelsOfRules(model).filter((label) => !labels.includes(label)),
      facts: [...new Set(walked.flatMap(({ steps: found, given }) => [given, ...found.map(({ expected }) => expected)]).flatMap((state) => Object.keys(state)))],
      starts: walked.map(({ start, given }) => ({ name: start, state: given })),
      steps,
      states: walked.flatMap((walk) => walk.reached),
    },
  };

  cache.set(key, fresh);

  return fresh;
}

/** Every step the model allows, each with the shortest way to it from a start, in plain values: what a test replays against the code. */
export const stepsOf = (model: Model): ModelSteps => read(model).steps;

/** The facts the files of the model declare, the kernel's left out, whether or not a state ever holds them. */
export const declaredFactsOf = (model: Model): string[] => read(model).declaredFacts;

const soupIn = (state: string): string => state.replace(/^\{\s*/, "").replace(/\s*\}$/, "");

const combinations = (choices: string[][]): string[][] =>
  choices.reduce<string[][]>((sofar, choice) => sofar.flatMap((chosen) => choice.map((one) => [...chosen, one])), [[]]);

/** The values the model can list for one argument sort: every reachable soup, or every constant of the sort. */
export function inputsOf(model: Model, sort: string): string[] {
  const { operators, stateTexts } = read(model);

  if (SOUP_SORTS.includes(sort)) {
    return sort === "Soup" ? stateTexts.map(soupIn) : stateTexts;
  }

  return operators.filter(({ domain, range }) => domain.length === 0 && range === sort).map(({ name }) => name);
}

const plainOf = (sort: string, text: string): PlainValue | PlainState =>
  SOUP_SORTS.includes(sort) ? plainState(parseMetaTerm(text)) : plainValue(parseMetaTerm(text));

const upTerms = ({ checkFile, module }: Model, terms: string[]) => runMaude(checkFile, [`select ${module} .`, ...terms.map((term) => `red upTerm(${term}) .`)]);

/** What Maude reduces each term to, as a meta-term; a term it cannot read gives no answer at all, so it is looked for on its own. */
function reductionsOf(model: Model, terms: string[]): string[] {
  const results = upTerms(model, terms).answers.map(resultOf);
  const complete = results.length === terms.length && results.every(Boolean);
  const unread = complete ? undefined : terms.find((term) => !resultOf(upTerms(model, [term]).answers[0] ?? ""));

  enforce(complete, `Maude could not reduce ${unread} in ${model.module}`);

  return results;
}

/** One application of an operator per input the model can list, with what Maude reduces it to; inputs the model does not define are left out. */
export function applicationsOf(model: Model, operator: OperatorOfModel): Application[] {
  const inputs = combinations(operator.domain.map((sort) => inputsOf(model, sort)));
  const terms = inputs.map((args) => `${operator.name}(${args.join(", ")})`);
  const metas = reductionsOf(model, [...terms, ...inputs.flat()]);
  const argMetas = metas.slice(terms.length);

  return terms.flatMap((told, index) => {
    const result = metas[index] ?? "";
    const args = operator.domain.map((sort, position) => plainOf(sort, argMetas[index * operator.domain.length + position] ?? ""));

    return result.includes(`'${operator.name}[`) ? [] : [{ operator: operator.name, args, expected: plainOf(operator.range, result), told }];
  });
}
