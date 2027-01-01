import { THE_READER, noReader, noStart, nameOf, notAFunction, parameterAmbiguous, ruleNeverFires, ruleParameterUnknown, ruleParametersUnreadable, startParameterUnknown, startParametersUnreadable, nearest, unknownKey, wrongArity } from "./messages.js";
import { candidatesFor, matchByName, parametersOf, type AnyFunction } from "./parameter-names.js";
import { entriesOf, type PlainState, type PlainValue } from "./plain-value.js";
import type { ModelSteps } from "./steps-of.js";

export const START = "start";

/** An unknown key further than this from every rule is taken for no misspelling of one. */
const TYPO_EDITS = 2;

export interface Problem {
  key: string;
  message: string;
}

interface Complaints {
  unreadable: (name: string, why: string) => string;
  unknown: (name: string, parameter: string, taken: number) => string;
}

function parameterProblem(key: string, given: AnyFunction, offered: Record<string, PlainValue>, complaints: Complaints): Problem[] {
  const parameters = parametersOf(given);
  const name = nameOf(given, key);

  if ("unreadable" in parameters) {
    return [{ key, message: complaints.unreadable(name, parameters.unreadable) }];
  }

  const ambiguous = parameters.names
    .map((parameter) => ({ parameter, competing: candidatesFor(parameter, Object.keys(offered), key === START) }))
    .find(({ competing }) => competing.length > 1);

  if (ambiguous) {
    return [{ key, message: parameterAmbiguous(name, ambiguous.parameter, ambiguous.competing) }];
  }

  return matchByName(parameters.names, offered, key === START).unmatched.slice(0, 1).map((parameter) => ({ key, message: complaints.unknown(name, parameter, parameters.names.length) }));
}

const factsOfStarts = ({ starts }: ModelSteps): PlainState => Object.assign({}, ...starts.map(({ state }) => state)) as PlainState;

/** What one start offers its function: every fact that any start has, empty where this start has none. */
export const offeredToStart = (model: ModelSteps, given: PlainState): PlainState =>
  Object.fromEntries(Object.keys(factsOfStarts(model)).map((fact) => [fact, entriesOf(given, fact)]));

/** A table that names a rule or "start", or that comes with a reader, is out to test the rules. */
export const testsRules = (model: ModelSteps, table: Record<string, unknown>, hasReader: boolean): boolean =>
  hasReader || [START, ...model.rules.map(({ label }) => label)].some((key) => Object.hasOwn(table, key));

/** The rules an unknown key of the table was most likely meant for: that mistake is reported under the key, and not again under the rule. */
export function misspeltRules(model: ModelSteps, table: Record<string, unknown>): Set<string> {
  const labels = model.rules.map(({ label }) => label);
  const known = [START, ...labels, ...model.neverFired, ...model.operators.map(({ name }) => name)];

  return new Set(Object.keys(table).filter((key) => !known.includes(key)).flatMap((key) => nearest(key, labels, TYPO_EDITS) ?? []));
}

/** Every mistake in a table that can be seen before one step runs, each under the key it is about. */
export function tableProblems(model: ModelSteps, table: Record<string, unknown>, hasReader: boolean): Problem[] {
  const given = factsOfStarts(model);
  const known = [...model.rules.map(({ label }) => label), ...model.neverFired, ...model.operators.map(({ name }) => name)];
  const rulesTested = testsRules(model, table, hasReader);

  const perKey = Object.entries(table).flatMap(([key, value]): Problem[] => {
    const rule = model.rules.find(({ label }) => label === key);
    const operator = model.operators.find(({ name }) => name === key);

    if (typeof value !== "function") {
      return [{ key, message: notAFunction(key, value) }];
    }
    const entry = value as AnyFunction;

    if (key === START) {
      return parameterProblem(key, entry, given, {
        unreadable: (name, why) => startParametersUnreadable(name, why, given),
        unknown: (name, parameter) => startParameterUnknown(name, parameter, given),
      });
    }
    if (rule) {
      return parameterProblem(key, entry, rule.offers, {
        unreadable: (name, why) => ruleParametersUnreadable(name, why, key, Object.keys(rule.offers)),
        unknown: (name, parameter, taken) => ruleParameterUnknown(name, parameter, key, rule.offers, taken),
      });
    }
    if (operator) {
      return entry.length === operator.domain.length ? [] : [{ key, message: wrongArity(nameOf(entry, key), entry.length, key, operator.domain) }];
    }

    return [{ key, message: model.neverFired.includes(key) ? ruleNeverFires(key, model.module) : unknownKey(key, model.module, known) }];
  });

  return [
    ...perKey,
    ...(rulesTested && !Object.hasOwn(table, START) ? [{ key: START, message: noStart(Object.keys(given)) }] : []),
    ...(rulesTested && !hasReader ? [{ key: THE_READER, message: noReader(model.facts) }] : []),
  ];
}
