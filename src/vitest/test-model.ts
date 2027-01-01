import { fileURLToPath } from "node:url";
import { afterAll, describe, it, type TestContext } from "vitest";
import { misspeltRules, offeredToStart, START, tableProblems, testsRules, type Problem } from "../behavior/check-table.js";
import {
  callsLeftOut,
  callText,
  differs,
  everyCallRefused,
  factLeftOut,
  factNotLeftOut,
  factSometimesRead,
  factsNotRead,
  forbiddenStepChanged,
  forbiddenStepsGone,
  maudeRequired,
  nameOf,
  noCallsLeftOut,
  noInputs,
  notAsked,
  nothingRead,
  operatorThrew,
  placeholder,
  readerNotAList,
  readerNotAnObject,
  readerUnknownName,
  requestUnknown,
  resultMismatch,
  ruleLeftOut,
  ruleWithoutFunction,
  startMismatch,
  startThrew,
  stateMismatch,
  stepNotCompared,
  stepsNotReplayed,
  stepThrew,
  THE_READER,
} from "../behavior/messages.js";
import { isAsked } from "../behavior/asked.js";
import { aroundUnusable, statesBefore } from "../behavior/ways-around.js";
import { forbiddenCalls } from "../behavior/forbidden-calls.js";
import { callArguments, offeredFor, parametersOf, type AnyFunction } from "../behavior/parameter-names.js";
import { bagOf, entriesOf, frozen, sameBag, SOUP_SORTS, spelled, type PlainState, type PlainValue } from "../behavior/plain-value.js";
import {
  applicationsOf,
  declaredFactsOf,
  stepsOf,
  toldCall,
  type Application,
  type ModelSteps,
  type OperatorOfModel,
  type RuleCall,
  type StateReached,
  type Step,
} from "../behavior/steps-of.js";
import { leftOutKey, leftOutProblems, type LeftOut } from "../behavior/left-out.js";
import { isMutantRun, modelCopyOf } from "../behavior/model-copy.js";
import { enforce } from "../enforce.js";
import { loadedSources } from "../maude/loaded-sources.js";
import { maudeAvailable, maudeBinary } from "../maude/run-maude.js";
import { writeReplayRecord } from "../replayed/replay-record.js";

export type { LeftOut };

export interface ModelUnderTest {
  /** the check file of the model, as a path from the working directory or as a URL beside the test file */
  checkFile: string | URL;
  module: string;
  /** the facts that stand for something asked from outside, which the test puts there and the code never does: a call the model forbids only because nothing asked for it is not tried */
  requests?: string[];
  leftOut?: LeftOut;
}

/** From a name of the model (a rule label, an operator, or "start") to the function of the project that stands for it. */
export type FunctionTable = Record<string, AnyFunction>;

/** What the system looks like now: one key per fact of the model, each holding a list. */
export type ReadState = () => unknown;

/** Why a test is skipped: the project has not written what it would need. */
class Skipped extends Error {}

class NotWrittenYet extends Skipped {}

/** Marks a place in a generated test file that the developer still has to fill in; a test that reaches it is skipped. */
export function notWrittenYet(): never {
  throw new NotWrittenYet("this place in the test file is still the generated placeholder");
}

type Call = (...args: Array<PlainValue | PlainState>) => unknown;

function argumentsFor(given: AnyFunction, key: string, offered: Record<string, PlainValue>): PlainValue[] {
  const parameters = parametersOf(given);

  return "names" in parameters ? callArguments(nameOf(given, key), parameters.names, offered, key === START) : [];
}

async function called(given: AnyFunction, key: string, args: Array<PlainValue | PlainState>, threw: (call: string) => string): Promise<unknown> {
  try {
    return await (given as Call)(...structuredClone(args));
  } catch (error) {
    if (error instanceof NotWrittenYet) {
      throw new NotWrittenYet(placeholder(key));
    }
    throw new Error(threw(callText(nameOf(given, key), args)), { cause: error });
  }
}

async function factsRead(readState: ReadState, { model, readable }: Readable): Promise<Record<string, unknown[]>> {
  const reader = nameOf(readState, THE_READER);
  const read = await readState();

  enforce(read !== null && typeof read === "object" && !Array.isArray(read), readerNotAnObject(reader, read));
  Object.entries(read).forEach(([key, value]) => {
    enforce(readable.includes(key), readerUnknownName(reader, key, model.facts));
    enforce(Array.isArray(value), readerNotAList(reader, key, value));
  });

  return { ...(read as Record<string, unknown[]>) };
}

/** The model and every fact a reader of it may return. */
interface Readable {
  model: ModelSteps;
  readable: string[];
}

/** A fact the reader returned right after the start stays observed: left out of a later read, it holds nothing. */
const observedIn = (atStart: Record<string, unknown[]>, read: Record<string, unknown[]>): Record<string, unknown[]> => ({
  ...Object.fromEntries(Object.keys(atStart).map((fact) => [fact, []])),
  ...read,
});

async function started(given: PlainState, table: FunctionTable, model: ModelSteps): Promise<string> {
  const start = table[START] as AnyFunction;
  const args = argumentsFor(start, START, offeredToStart(model, given));

  await called(start, START, args, startThrew);

  return callText(nameOf(start, START), args);
}

interface Walk {
  given: PlainState;
  path: RuleCall[];
  told: string;
}

interface Arrival {
  atStart: Record<string, unknown[]>;
  /** the last call of the way, as the code was called */
  last: string;
}

async function walk({ given, path, told }: Walk, table: FunctionTable, readState: ReadState, facts: Readable): Promise<Arrival> {
  const startCall = await started(given, table, facts.model);
  const atStart = await factsRead(readState, facts);

  enforce(!differs(given, atStart), startMismatch(startCall, given, atStart));
  let last = "";

  for (const [index, { rule, values }] of path.entries()) {
    const step = table[rule] as AnyFunction;
    const args = argumentsFor(step, rule, values);

    last = callText(nameOf(step, rule), args);
    await called(step, rule, args, (call) => stepThrew(call, index + 1, path.length, told));
  }

  return { atStart, last };
}

const changedBy = (before: PlainState, after: PlainState): string[] =>
  [...new Set([...Object.keys(before), ...Object.keys(after)])].filter((fact) => !sameBag(entriesOf(before, fact), entriesOf(after, fact)));

/** Gives back the facts the step was compared on. */
async function replay(step: Step, before: PlainState, table: FunctionTable, readState: ReadState, facts: Registration): Promise<string[]> {
  const { model, reasons, mutated } = facts;
  const { atStart, last } = await walk(step, table, readState, facts);
  const read = observedIn(atStart, await factsRead(readState, facts));
  const stale = Object.keys(read).find((fact) => reasons.facts.has(fact) && !Object.hasOwn(atStart, fact));
  const rule = step.path.at(-1)?.rule ?? "";
  const where = model.rules.find(({ label }) => label === rule)?.where ?? "";
  const changed = changedBy(before, step.expected);

  enforce(mutated || stale === undefined, factNotLeftOut(nameOf(readState, THE_READER), stale ?? ""));
  enforce(!differs(step.expected, read), stateMismatch({ call: last, step: step.path.length, of: step.path.length, told: step.told, rule, where }, step.expected, read));
  if (changed.length > 0 && !changed.some((fact) => Object.hasOwn(read, fact))) {
    throw new Skipped(stepNotCompared(nameOf(readState, THE_READER), changed));
  }

  return Object.keys(read);
}

const frozenRead = (read: Record<string, unknown[]>): Record<string, unknown[]> =>
  Object.fromEntries(Object.entries(read).map(([fact, entries]) => [fact, entries.map(frozen)]));

/** What a forbidden call changed, or nothing. A refusal may be a thrown error or a plain return: what counts is that the state stays as it was. */
async function changedByForbidden(state: StateReached, call: RuleCall, table: FunctionTable, readState: ReadState, facts: Readable): Promise<string | undefined> {
  const { atStart } = await walk(state, table, readState, facts);
  const seenBefore = frozenRead(observedIn(atStart, await factsRead(readState, facts)));
  const forbidden = table[call.rule] as AnyFunction;
  const args = argumentsFor(forbidden, call.rule, call.values);

  try {
    await called(forbidden, call.rule, args, String);
  } catch (error) {
    if (error instanceof Skipped) {
      throw error;
    }
  }
  const seenAfter = observedIn(atStart, await factsRead(readState, facts));
  const before = observedIn(seenAfter, seenBefore);
  const after = observedIn(seenBefore, seenAfter);

  return differs(before as PlainState, after)
    ? forbiddenStepChanged({ call: callText(nameOf(forbidden, call.rule), args), step: toldCall(call), after: state.told }, before, after)
    : undefined;
}

async function refuse(...forbidden: Parameters<typeof changedByForbidden>): Promise<void> {
  const change = await changedByForbidden(...forbidden);

  enforce(change === undefined, change ?? "");
}

const refusalName = (call: RuleCall, { told }: StateReached): string => `refuses ${toldCall(call)} ${told === "" ? "in the start state" : `after ${told}`}`;

async function apply(application: Application, { range }: OperatorOfModel, given: AnyFunction): Promise<void> {
  const spelling = SOUP_SORTS.includes(range) ? spelledAsBags : spelled;
  const actual = await called(given, application.operator, application.args, operatorThrew);

  enforce(
    spelling(actual) === spelling(application.expected),
    resultMismatch(callText(nameOf(given, application.operator), application.args), application.expected, actual),
  );
}

const isEmptyList = (value: unknown): boolean => Array.isArray(value) && value.length === 0;

/** A state compares fact by fact: a list is a bag, and an empty one says no more than a fact that is left out. */
function spelledAsBags(value: unknown): string {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return spelled(value);
  }
  const facts = Object.entries(value).filter(([, inner]) => !isEmptyList(inner));

  return spelled(Object.fromEntries(facts.map(([fact, inner]) => [fact, Array.isArray(inner) ? bagOf(inner) : inner])));
}

const orSkipped = (run: () => Promise<void>) => async (context: TestContext): Promise<void> => {
  try {
    await run();
  } catch (error) {
    const required = error instanceof NotWrittenYet && process.env.SPEC_PROOF_REQUIRED === "1";

    if (!(error instanceof Skipped) || required) {
      throw error;
    }
    context.skip(error.message);
  }
};

const failing = (message: string) => (): never => {
  throw new Error(message);
};

type Located = Required<ModelUnderTest> & { checkFile: string };

/** What every group of tests of one testModel call is registered from. */
interface Registration {
  model: ModelSteps;
  /** the facts of the states and the facts the files declare: what a reader may return and leftOut may name */
  readable: string[];
  located: Located;
  table: FunctionTable;
  reader: ReadState;
  stateBefore: (step: Step) => PlainState;
  /** what leftOut says, which is nothing for a table that tests no rule: its mistakes are told all the same */
  leftOut: LeftOut;
  /** the reasons of leftOut without its mistaken entries */
  reasons: Record<keyof LeftOut, Map<string, string>>;
  /** the mistakes in the table and in leftOut, each the failure of a test of its own */
  problems: Problem[];
  rulesTested: boolean;
  mutated: boolean;
  /** a start and a reader are there to replay from */
  ready: boolean;
  /** the rules and facts that the steps run so far have compared with the code */
  compared: { rules: Set<string>; facts: Set<string> };
  broken(key: string): boolean;
  /** the table has an entry under the key, and nothing is wrong with it */
  usable(key: string): boolean;
}

function registrationOf(model: ModelSteps, located: Located, table: FunctionTable, readState: ReadState | undefined): Registration {
  const rulesTested = testsRules(model, table, readState !== undefined);
  const mutated = isMutantRun(process.env);
  const leftOut: LeftOut = rulesTested ? located.leftOut : {};
  const readable = [...new Set([...model.facts, ...declaredFactsOf(located)])];
  const leftOutMistakes = leftOutProblems(model, table, located.leftOut, readable, rulesTested);
  const mistaken = new Set(leftOutMistakes.map(({ key }) => key));
  const reasonsFor = (kind: keyof LeftOut): Map<string, string> => new Map(Object.entries(leftOut[kind] ?? {}).filter(([name]) => !mistaken.has(leftOutKey(kind, name))));
  const problems = [...tableProblems(model, table, readState !== undefined), ...(mutated ? [] : leftOutMistakes)];
  const brokenKeys = new Set(problems.map(({ key }) => key));
  const broken = (key: string): boolean => brokenKeys.has(key);
  const usable = (key: string): boolean => Object.hasOwn(table, key) && !broken(key);

  const walked = aroundUnusable(model, usable);

  return {
    model: walked,
    readable,
    located,
    table,
    reader: readState ?? (() => ({})),
    stateBefore: statesBefore(walked),
    leftOut,
    reasons: { facts: reasonsFor("facts"), rules: reasonsFor("rules"), forbiddenCalls: reasonsFor("forbiddenCalls") },
    problems,
    rulesTested,
    mutated,
    ready: usable(START) && readState !== undefined && !broken(THE_READER),
    compared: { rules: new Set(), facts: new Set() },
    broken,
    usable,
  };
}

function registerMistakes({ model, located, problems }: Registration): void {
  problems.forEach(({ key, message }) => it(key, failing(message)));
  located.requests.filter((request) => !model.facts.includes(request)).forEach((request) => it(`request ${request}`, failing(requestUnknown(request, model.facts))));
}

function registerRulesWithoutFunction({ model, table, leftOut, rulesTested, mutated }: Registration): void {
  const misspelt = misspeltRules(model, table);

  model.rules
    .filter(({ label }) => rulesTested && !misspelt.has(label) && !Object.hasOwn(table, label) && !Object.hasOwn(leftOut.rules ?? {}, label))
    .forEach(({ label }) => (mutated ? it.todo(`${label}: no function is given for this rule`) : it(label, failing(ruleWithoutFunction(label, model.module)))));
}

function registerLeftOut({ reasons }: Registration): void {
  reasons.facts.forEach((why, fact) => it.skip(factLeftOut(fact, why), () => undefined));
  reasons.rules.forEach((why, rule) => it.skip(ruleLeftOut(rule, why), () => undefined));
}

function recordReplayed({ model, located, reasons, rulesTested, compared }: Registration): void {
  if (!rulesTested) {
    return;
  }
  const leftOut = {
    facts: Object.fromEntries(reasons.facts),
    rules: Object.fromEntries(reasons.rules),
    forbiddenCalls: Object.fromEntries(reasons.forbiddenCalls),
  };

  const files = loadedSources(located.checkFile).map(({ file }) => file);

  afterAll(() => writeReplayRecord({ module: model.module, files, replayed: [...compared.rules], facts: [...compared.facts], leftOut }, process.env));
}

/** The facts the reader returns right after a start, one list for each start of the model. */
async function readAfterStarts(registration: Registration): Promise<string[][]> {
  const { model, table, reader } = registration;
  const readAtStarts: string[][] = [];

  for (const { state } of model.starts) {
    await started(state, table, model);
    readAtStarts.push(Object.keys(await factsRead(reader, registration)));
  }

  return readAtStarts;
}

/** Holds what the reader does not return against what leftOut says of the facts. */
async function compareFactsRead(registration: Registration): Promise<void> {
  const { model, reader, leftOut, reasons, mutated } = registration;
  const readAtStarts = await readAfterStarts(registration);
  const name = nameOf(reader, THE_READER);
  const everRead = (fact: string): boolean => readAtStarts.some((read) => read.includes(fact));
  const unread = model.facts.filter((fact) => readAtStarts.some((read) => !read.includes(fact)));
  const sometimesRead = unread.find(everRead);
  const unexplained = unread.filter((fact) => !Object.hasOwn(leftOut.facts ?? {}, fact));
  const stale = [...reasons.facts.keys()].filter(everRead);

  enforce(model.facts.length === 0 || model.facts.some(everRead), nothingRead(name, model.facts));
  enforce(mutated || sometimesRead === undefined, factSometimesRead(name, sometimesRead ?? ""));
  if (mutated && unexplained.length > 0) {
    throw new Skipped(factsNotRead(name, model.facts, unexplained));
  }
  enforce(unexplained.length === 0, factsNotRead(name, model.facts, unexplained));
  enforce(mutated || stale.length === 0, factNotLeftOut(name, stale[0] ?? ""));
}

function registerFactsTest(registration: Registration): void {
  if (registration.ready) {
    it("facts the code does not read", orSkipped(() => compareFactsRead(registration)));
  }
}

interface Refusal {
  state: StateReached;
  call: RuleCall;
  /** the model does not forbid the call only because nothing asked for it */
  asked: boolean;
}

/** The calls the model forbids of one rule, from every state the table can walk to. */
function forbiddenCallsIn({ model, located, table, usable }: Registration): (label: string) => Refusal[] {
  const functions = [...new Set(Object.values(table))];
  /** What the code sees of a call: two rules may stand for one function. */
  const codeCall = ({ rule, values }: RuleCall): string => {
    const given = table[rule] as AnyFunction;

    return `${functions.indexOf(given)} ${spelled(argumentsFor(given, rule, values))}`;
  };
  /** A call with only the values its function takes, so that a variable the code never sees multiplies nothing. */
  const asTheCodeTakesIt = ({ rule, values }: RuleCall): RuleCall => {
    const parameters = parametersOf(table[rule] as AnyFunction);
    const taken = ("names" in parameters ? parameters.names : []).map((name) => offeredFor(name, Object.keys(values), false));

    return { rule, values: Object.fromEntries(Object.entries(values).filter(([variable]) => taken.includes(variable))) };
  };
  const declared = Object.fromEntries(model.rules.map(({ label, declared: values }) => [label, values]));
  const refusalsIn = (state: StateReached, made: RuleCall[]): RuleCall[] => {
    const steps = state.allowed.filter(({ rule }) => usable(rule)).map(asTheCodeTakesIt);
    const allowed = new Set(steps.map(codeCall));

    return forbiddenCalls(steps, made, declared).filter((call) => !allowed.has(codeCall(call)));
  };
  const leftOf = (label: string): string => model.rules.find((rule) => rule.label === label)?.left ?? "";

  return (label) => {
    const made = model.states.flatMap(({ allowed }) => allowed.filter(({ rule }) => rule === label)).map(asTheCodeTakesIt);

    return model.states
      .filter(({ path }) => path.every(({ rule }) => usable(rule)))
      .flatMap((state) => refusalsIn(state, made).map((call) => ({ state, call, asked: isAsked(leftOf(label), located.requests, call.values, state.state) })));
  };
}

/** One test for each step whose last call is the rule; the steps the table cannot walk to are told apart. */
function registerSteps(registration: Registration, label: string): void {
  const { model, table, reader, stateBefore, usable, compared } = registration;
  const unreplayed = new Map<string, number>();
  const compare = async (step: Step): Promise<void> => {
    const facts = await replay(step, stateBefore(step), table, reader, registration);

    compared.rules.add(label);
    facts.forEach((fact) => compared.facts.add(fact));
  };

  model.steps
    .filter(({ path }) => path.at(-1)?.rule === label)
    .forEach((step) => {
      const missing = step.path.find(({ rule }) => !usable(rule))?.rule;

      if (missing === undefined) {
        it(step.told, orSkipped(() => compare(step)));
      } else if (Object.hasOwn(table, missing)) {
        it.todo(`${step.told}: the way there needs the rule ${missing}`);
      } else {
        unreplayed.set(missing, (unreplayed.get(missing) ?? 0) + 1);
      }
    });
  unreplayed.forEach((count, missing) => it.skip(stepsNotReplayed(count, missing), () => undefined));
}

const EVERY_CALL_MS = 60_000;

/** Skips at the first call the code lets through, which is what the reason is for, and fails when it refuses them all. */
async function findCallGoingThrough(registration: Registration, label: string, asked: Refusal[]): Promise<void> {
  const { table, reader } = registration;

  for (const { state, call } of asked) {
    const change = await changedByForbidden(state, call, table, reader, registration);

    if (change !== undefined) {
      throw new Skipped(change);
    }
  }
  throw new Error(everyCallRefused(label));
}

function registerRefusals(registration: Registration, label: string, refusals: Refusal[]): void {
  const { located, table, reader, reasons, mutated } = registration;
  const asked = refusals.filter((refusal) => refusal.asked);
  const unasked = refusals.length - asked.length;
  const why = reasons.forbiddenCalls.get(label);

  if (why === undefined) {
    asked.forEach(({ state, call }) => it(refusalName(call, state), orSkipped(() => refuse(state, call, table, reader, registration))));
  } else if (asked.length > 0) {
    it.skipIf(mutated)(callsLeftOut(label, asked.length, why), orSkipped(() => findCallGoingThrough(registration, label, asked)), EVERY_CALL_MS);
  }
  if (unasked > 0) {
    it.skip(notAsked(label, unasked, located.requests), () => undefined);
  }
}

function registerRules(registration: Registration, refusalsOf: (label: string) => Refusal[]): void {
  const { model, ready, usable } = registration;

  model.rules
    .filter(({ label }) => usable(label) && ready)
    .forEach(({ label }) =>
      describe(label, () => {
        registerSteps(registration, label);
        registerRefusals(registration, label, refusalsOf(label));
      }),
    );
}

/** A reason in leftOut.forbiddenCalls that leaves nothing out is a mistake, seen only once the calls are known. */
function registerIdleReasons({ reasons, mutated, ready, broken, usable }: Registration, refusalsOf: (label: string) => Refusal[]): void {
  [...reasons.forbiddenCalls.keys()]
    .filter((rule) => !mutated && ready && !broken(rule) && !(usable(rule) && refusalsOf(rule).some(({ asked }) => asked)))
    .forEach((rule) => it(leftOutKey("forbiddenCalls", rule), failing(noCallsLeftOut(rule))));
}

function registerOperators({ model, located, table, usable }: Registration): void {
  model.operators
    .filter(({ name }) => usable(name))
    .forEach((operator) =>
      describe(operator.name, () => {
        const applications = applicationsOf(located, operator);

        if (applications.length === 0) {
          it("inputs", failing(noInputs(operator.name, operator.domain)));
        }
        applications.forEach((application) => it(application.told, orSkipped(() => apply(application, operator, table[operator.name] as AnyFunction))));
      }),
    );
}

/** The order here is the order the tests are reported in. */
function register(registration: Registration): void {
  const refusalsOf = forbiddenCallsIn(registration);

  registerMistakes(registration);
  registerRulesWithoutFunction(registration);
  registerLeftOut(registration);
  recordReplayed(registration);
  registerFactsTest(registration);
  registerRules(registration, refusalsOf);
  registerIdleReasons(registration, refusalsOf);
  registerOperators(registration);
}

/** Tests the functions of a table against the model: every step the model allows is replayed on the code, and the state the code is in is compared with the state the model expects. */
export function testModel(model: ModelUnderTest, table: FunctionTable, readState?: ReadState): void {
  const located = {
    checkFile: modelCopyOf(model.checkFile instanceof URL ? fileURLToPath(model.checkFile) : model.checkFile, process.env),
    module: model.module,
    requests: model.requests ?? [],
    leftOut: model.leftOut ?? {},
  };

  describe(model.module, () => {
    if ("forbiddenSteps" in model && model.forbiddenSteps === false) {
      it("forbiddenSteps", failing(forbiddenStepsGone));
    }
    if (!maudeAvailable()) {
      enforce(process.env.SPEC_PROOF_REQUIRED !== "1", maudeRequired(maudeBinary()));
      it.skip("skipped, Maude not found (set MAUDE)", () => undefined);

      return;
    }
    let steps: ModelSteps;

    try {
      steps = stepsOf(located);
    } catch (error) {
      it("the model loads", failing(error instanceof Error ? error.message : String(error)));

      return;
    }
    register(registrationOf(steps, located, table, readState));
  });
}
