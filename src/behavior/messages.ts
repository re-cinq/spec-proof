import { bagOf, entriesOf, SOUP_SORTS, type PlainState, type PlainValue } from "./plain-value.js";
import { parameterName } from "./model-names.js";

const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;

/** A value the way a developer would type it in a test. */
export function literal(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(literal).join(", ")}]`;
  }
  if (typeof value === "function") {
    return "a function";
  }
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value).map(([key, inner]) => `${IDENTIFIER.test(key) ? key : JSON.stringify(key)}: ${literal(inner)}`);

    return entries.length === 0 ? "{}" : `{ ${entries.join(", ")} }`;
  }

  return typeof value === "string" ? JSON.stringify(value) : String(value);
}

const listed = (names: string[]): string => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} or ${names.at(-1)}`);

const lines = (...text: string[]): string => text.join("\n");

/** The key under which a mistake of the reader is reported. */
export const THE_READER = "the reader";

/** An arrow written inside a table is named after its key by JavaScript, which is no name the developer gave it. */
export function nameOf(given: unknown, key: string): string {
  if (key === THE_READER && (typeof given !== "function" || given.name === "")) {
    return "the function that reads the state";
  }
  const name = typeof given === "function" ? given.name.replace(/^(bound )+/, "") : "";
  const onlyTheKey = name === key && (key === "start" || !IDENTIFIER.test(key));

  return name === "" || onlyTheKey ? `the function for "${key}"` : name;
}

/** A call the way a developer would write it; a function without a name of its own cannot be written in front of its arguments. */
export const callText = (name: string, args: unknown[]): string => `${name}${isUnnamed(name) ? " with " : ""}(${args.map(literal).join(", ")})`;

const offeredText = (offered: Record<string, unknown>): string =>
  Object.entries(offered).map(([name, value]) => `${name} (${literal(value)})`).join(", ");

function isUnnamed(name: string): boolean {
  return name.startsWith("the function ");
}

const opening = (name: string): string => (isUnnamed(name) ? `T${name.slice(1)}` : name);

const wrapped = (parameters: string[], name: string, passed: string[] = parameters): string =>
  `(${parameters.join(", ")}) => ${isUnnamed(name) ? "yourFunction" : name}(${passed.join(", ")})`;

export function ruleParameterUnknown(name: string, parameter: string, rule: string, offers: Record<string, PlainValue>, taken = 1): string {
  const variables = Object.keys(offers).map(parameterName);

  return lines(
    `${opening(name)} has a parameter "${parameter}".`,
    variables.length === 0 ? `The rule "${rule}" offers no values.` : `The rule "${rule}" offers these values: ${offeredText(offers)}.`,
    variables.length === 0
      ? `Remove the parameter, or wrap the function: ${wrapped([], name)}.`
      : `Rename the parameter to ${listed(variables)}, or wrap the function: ${wrapped(variables.slice(0, Math.max(taken, 1)), name)}.`,
  );
}

/** What a parameter of the start function may be called: plural for a fact that holds several entries. */
const factParameters = (given: PlainState): string[] =>
  Object.entries(given).map(([fact, entries]) => (entries.length > 1 ? `${fact}s` : fact));

const startFacts = (given: PlainState): string =>
  Object.keys(given).length === 0 ? "The start state of the model has no facts." : `The start state of the model has these facts: ${offeredText(given)}.`;

export function startParameterUnknown(name: string, parameter: string, given: PlainState): string {
  const parameters = factParameters(given);

  return lines(
    `${opening(name)} has a parameter "${parameter}".`,
    startFacts(given),
    parameters.length === 0
      ? `Remove the parameter, or wrap the function: ${wrapped([], name)}.`
      : `Rename the parameter to ${listed(parameters)}, or wrap the function: ${wrapped(parameters.slice(0, 1), name)}.`,
  );
}

const ORDINALS = ["first", "second", "third", "fourth", "fifth"];

/** An arrow with plain parameters that hands them on; a destructured parameter gets its value put back into an object. */
function arrowAround(name: string, parameters: string[], why: string): string {
  const destructured = ORDINALS.findIndex((ordinal) => why === `the ${ordinal} one is destructured`);
  const taken = parameters.slice(0, Math.max(destructured, 0) + 1);

  return wrapped(taken, name, taken.map((parameter, position) => (position === destructured ? `{ ${parameter} }` : parameter)));
}

function unreadableMessage(name: string, why: string, offer: string, parameters: string[]): string {
  return lines(
    `The parameters of ${name} cannot be matched by name, because ${why}.`,
    offer,
    `Wrap the function: ${arrowAround(name, parameters, why)}.`,
  );
}

const offeredNames = (from: string, offered: string[]): string =>
  offered.length === 0 ? `${from} offers no values.` : `${from} offers these values${from === "The model" ? " here" : ""}: ${offered.join(", ")}.`;

const lowercased = (names: string[]): string[] => names.map(parameterName);

export const parametersUnreadable = (name: string, why: string, offered: string[]): string =>
  unreadableMessage(name, why, offeredNames("The model", offered), lowercased(offered));

export const ruleParametersUnreadable = (name: string, why: string, rule: string, offered: string[]): string =>
  unreadableMessage(name, why, offeredNames(`The rule "${rule}"`, offered), lowercased(offered));

export const startParametersUnreadable = (name: string, why: string, given: PlainState): string =>
  unreadableMessage(name, why, startFacts(given), factParameters(given));

const joined = (items: string[]): string => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`);

const sortPhrase = (sort: string): string => (SOUP_SORTS.includes(sort) ? "a state" : `${/^[AEIOU]/.test(sort) ? "an" : "a"} ${sort}`);

const argumentCount = (count: number): string => `${count} ${count === 1 ? "argument" : "arguments"}`;

export const wrongArity = (name: string, takes: number, operator: string, domain: string[]): string =>
  lines(
    `${opening(name)} takes ${argumentCount(takes)}.`,
    `The operator "${operator}" of the model takes ${domain.length}: ${joined(domain.map(sortPhrase))}.`,
    `Give a function of ${argumentCount(domain.length)}${domain.length > 1 ? ", in that order" : ""}.`,
  );

function distance(left: string, right: string): number {
  const fromNothing = Array.from({ length: right.length + 1 }, (_, column) => column);
  const lastRow = [...left].reduce((above, letter, row) => {
    const current = [row + 1];

    [...right].forEach((other, column) => {
      current.push(Math.min((above[column + 1] ?? 0) + 1, (current[column] ?? 0) + 1, (above[column] ?? 0) + (letter === other ? 0 : 1)));
    });

    return current;
  }, fromNothing);

  return lastRow.at(-1) ?? 0;
}

export const nearest = (name: string, known: string[], within = Infinity): string | undefined =>
  known.map((one) => ({ one, far: distance(name, one) })).filter(({ far }) => far <= within).sort((left, right) => left.far - right.far)[0]?.one;

export const unknownKey = (key: string, module: string, known: string[]): string => {
  const close = nearest(key, known);

  return lines(
    `"${key}" is not a rule or an operator of the model ${module}.`,
    ...(close === undefined
      ? ["The model has no rule and no operator that a table can name.", "Check the module name you gave to testModel."]
      : [`The nearest name is "${close}". Run "spec-proof steps" to list all of them.`]),
  );
};

export const noStart = (facts: string[]): string =>
  lines(
    'The table tests the rules of the model and has no "start" function.',
    facts.length === 0 ? "The start state of the model has no facts." : `The start state of the model has these facts: ${facts.join(", ")}.`,
    "Add start: a function that puts your system into that state.",
  );

export const noReader = (facts: string[]): string =>
  lines(
    "The table tests the rules of the model, and no function to read the state was given.",
    facts.length === 0 ? "The model keeps no facts." : `The model keeps these facts: ${facts.join(", ")}.`,
    "Give a third argument to testModel: a function that returns the facts your system holds, each as a list.",
  );

export const notAFunction = (key: string, value: unknown): string =>
  lines(
    `The entry "${key}" is ${value === undefined ? "undefined" : literal(value)}, and a function is needed.`,
    value === undefined ? "Check the import of the function you meant to put there." : "Put a function of your project there.",
  );

export const noInputs = (operator: string, domain: string[]): string =>
  lines(
    `The model can list no inputs for the operator "${operator}", which takes ${joined(domain.map(sortPhrase))}.`,
    "Inputs come from the states the model reaches and from the constants of each sort.",
    "Leave this operator out of the table, or give the missing sort a constant in the model.",
  );

const returned = (value: unknown): string => (value === undefined ? "nothing" : literal(value));

export function readerUnknownName(reader: string, key: string, facts: string[]): string {
  const close = nearest(key, facts);

  return lines(
    `${opening(reader)} returned "${key}".`,
    ...(close === undefined ? ["The model has no facts.", "Remove that key."] : [`The facts of the model are: ${facts.join(", ")}.`, `Rename the key to ${close}.`]),
  );
}

export function readerNotAList(reader: string, key: string, value: unknown): string {
  const missing = value === undefined || value === null;
  const found = value === undefined ? `nothing for ${key}` : `${key}: ${literal(value)}`;

  return lines(
    `${opening(reader)} returned ${found}, and a list is needed, since a fact can occur several times.`,
    missing ? `Return ${key}: [] when there is none.` : `Return ${key}: [${literal(value)}].`,
  );
}

export const readerNotAnObject = (reader: string, value: unknown): string =>
  lines(`${opening(reader)} returned ${returned(value)}, and an object is needed.`, "Return one key for each fact of the model, each holding a list.");

export const stepThrew = (call: string, step: number, of: number, told: string): string =>
  lines(`${opening(call)} threw in step ${step} of ${of}: ${told}.`, "The model allows this step, so the code must not refuse it.");

export const startThrew = (call: string): string =>
  lines(
    `${opening(call)} threw while putting the system into the start state of the model.`,
    "Every step begins in that state, so the start function must not refuse it.",
  );

export const operatorThrew = (call: string): string =>
  lines(`${opening(call)} threw.`, "The model defines a result for these arguments.", "Make the function return that result without throwing.");

export const factsNotRead = (reader: string, facts: string[], unread: string[]): string =>
  lines(
    `${opening(reader)} does not return: ${joined(unread)}.`,
    `The facts of the model are: ${facts.join(", ")}.`,
    `Return ${joined(unread)} from ${reader}, ${unread.length === 1 ? "as a list, so that every step compares it" : "as lists, so that every step compares them"}.`,
    `Or say why the code does not hold ${unread.length === 1 ? "it" : "them"}: ${leftOutExample("facts", unread)}.`,
  );

export const factSometimesRead = (reader: string, fact: string): string =>
  lines(
    `${opening(reader)} returns ${fact} after some starts and not after others.`,
    "Return it after every start, as an empty list when there is none, or after no start and name it in leftOut.facts.",
  );

const leftOutExample = (kind: string, names: string[]): string => `leftOut: ${literal({ [kind]: Object.fromEntries(names.map((name) => [name, "<why>"])) })}`;

export const ruleWithoutFunction = (rule: string, module: string): string =>
  lines(
    `The rule "${rule}" fires in the model ${module}, and the table has no function for it.`,
    `Give a function that does this step, or say why there is none: ${leftOutExample("rules", [rule])}.`,
  );

export const factNotLeftOut = (reader: string, fact: string): string =>
  lines(`${opening(reader)} returns ${fact}, which leftOut.facts says it leaves out.`, `Remove ${fact} from leftOut.facts.`);

export const leftOutUnknown = (kind: string, name: string, known: string[]): string => {
  const noun = kind === "facts" ? "fact" : "rule";
  const close = nearest(name, known);

  return lines(
    `"${name}" is left out in leftOut.${kind} and is no ${noun} of the model.`,
    close === undefined ? `The model has no ${noun}s.` : `The nearest name is "${close}".`,
  );
};

export const leftOutWithoutReason = (kind: string, name: string): string =>
  lines(`leftOut.${kind}.${name} gives no reason.`, "Say why the code cannot be compared here; a model and a code that disagree are no reason: one of them is wrong.");

export const leftOutUnused = (kind: string, name: string): string => lines(`leftOut.${kind}.${name} leaves nothing out, since this table tests no rule.`, "Remove it.");

export const ruleNotLeftOut = (rule: string): string => lines(`The table has a function for "${rule}", and leftOut.rules says it is left out.`, "Remove one of the two.");

export const noCallsLeftOut = (rule: string): string =>
  lines(`The model forbids no call of "${rule}" that this table could try, so there is nothing to leave out.`, `Remove "${rule}" from leftOut.forbiddenCalls.`);

export const everyCallRefused = (rule: string): string =>
  lines(`The code refuses every call of "${rule}" that the model forbids, so the two agree and there is nothing to leave out.`, `Remove "${rule}" from leftOut.forbiddenCalls.`);

export const forbiddenStepsGone = lines(
  "forbiddenSteps: false is no longer read.",
  'Name each rule whose forbidden calls the code lets through, with the reason: leftOut: { forbiddenCalls: { "<rule>": "<why>" } }.',
);

export const factLeftOut = (fact: string, why: string): string => `the fact ${fact} is left out: ${why}`;

export const ruleLeftOut = (rule: string, why: string): string => `the rule ${rule} is left out: ${why}`;

export const callsLeftOut = (rule: string, calls: number, why: string): string =>
  `${calls} forbidden ${calls === 1 ? "call" : "calls"} of ${rule} ${calls === 1 ? "is" : "are"} left out: ${why}`;

export const stepsNotReplayed = (steps: number, rule: string): string =>
  `${steps} ${steps === 1 ? "step is" : "steps are"} not replayed: the way there needs the rule ${rule}`;

/** A step that passes while the reader returns none of the facts it changes has compared nothing. */
export const stepNotCompared = (reader: string, changed: string[]): string =>
  lines(
    `${opening(reader)} returns none of the facts this step changes: ${changed.join(", ")}.`,
    `The step would pass whatever the code did. Return ${changed.length === 1 ? "it" : "one of them"} from ${reader}, as a list, so that this step is compared.`,
  );

export const requestUnknown = (request: string, facts: string[]): string =>
  lines(`"${request}" is given as a request and is no fact of the model.`, `The facts of the model are: ${facts.join(", ")}.`);

/** The name of the one skipped test that stands for the forbidden calls of a rule nothing asked for. */
export const notAsked = (rule: string, calls: number, requests: string[]): string =>
  `${calls} ${calls === 1 ? "call" : "calls"} of ${rule} ${calls === 1 ? "is" : "are"} not tried: nothing asked for ${calls === 1 ? "it" : "them"} (${requests.join(", ")})`;

export const maudeRequired = (binary: string): string =>
  lines(
    `spec-proof is required here and Maude did not start (${binary}).`,
    "SPEC_PROOF_REQUIRED=1 turns the skipped tests into this failure.",
    "Set MAUDE to the Maude binary.",
  );

export const didNotLoad = (module: string, complaints: string[]): string =>
  lines(
    `The model ${module} did not load.`,
    ...(complaints.length === 0 ? ["Maude printed no warning; check that the module name is the one in the check file."] : complaints),
    'Run "spec-proof lint --load" on it first.',
  );

export const ruleNeverFires = (rule: string, module: string): string =>
  lines(
    `"${rule}" is a rule of the model ${module}, and it never fires from a start.`,
    "No step of the model uses it, so nothing can be tested for it.",
    `Remove the entry "${rule}" from the table, or change the model so that the rule can fire.`,
  );

export const placeholder = (key: string): string => `the function for "${key}" is still the generated placeholder`;

const differing = (expected: PlainState, actual: Record<string, unknown[]>): string[] =>
  Object.keys(actual).filter((name) => JSON.stringify(bagOf(actual[name] ?? [])) !== JSON.stringify(bagOf(entriesOf(expected, name))));

export const differs = (expected: PlainState, actual: Record<string, unknown[]>): boolean => differing(expected, actual).length > 0;

const side = (label: string, value: string, width = "the model expects".length + 3): string => `    ${label.padEnd(width)}${value}`;

const sameOnBothSides = (names: string[]): string[] =>
  names.length === 0 ? [] : [`  ${joined(names)} ${names.length === 1 ? "is" : "are"} the same on both sides.`];

function comparison(expected: PlainState, actual: Record<string, unknown[]>, modelSide: string): string[] {
  const wrong = differing(expected, actual);
  const right = Object.keys(actual).filter((name) => !wrong.includes(name));
  const width = modelSide.length + 3;

  return [
    ...wrong.flatMap((name) => ["", `  ${name}`, side(modelSide, literal(entriesOf(expected, name)), width), side("the code has", literal(actual[name]), width)]),
    "",
    ...sameOnBothSides(right),
  ];
}

export function stateMismatch(
  after: { call: string; step: number; of: number; told: string; rule: string; where: string },
  expected: PlainState,
  actual: Record<string, unknown[]>,
): string {
  const place = after.where === "" ? "" : `, in ${after.where}`;

  return lines(
    `after ${after.call}, in step ${after.step} of ${after.of}: ${after.told}`,
    ...comparison(expected, actual, "the model expects"),
    `  The model's rule for this step is "${after.rule}"${place}.`,
  );
}

export function forbiddenStepChanged(
  refused: { call: string; step: string; after: string },
  before: Record<string, unknown[]>,
  actual: Record<string, unknown[]>,
): string {
  const place = refused.after === "" ? "in the start state" : `after: ${refused.after}`;

  return lines(
    `${refused.call} changed the state where the model forbids it, ${place}`,
    ...comparison(before as PlainState, actual, "before the call"),
    `  The model has no step ${refused.step} from this state, so the code must refuse the call and leave the state as it was.`,
  );
}

export const startMismatch = (call: string, expected: PlainState, actual: Record<string, unknown[]>): string =>
  lines(
    `after ${call} the code must be in the start state of the model`,
    ...comparison(expected, actual, "the model starts with"),
    "  Change the start function so that it leaves exactly the state of the model.",
  );

export const resultMismatch = (call: string, expected: unknown, actual: unknown): string =>
  lines(
    `${opening(call)} returned another value than the model reduces it to`,
    "",
    side("the model expects", literal(expected)),
    side("the code returned", returned(actual)),
    "",
    "  Make the function return what the model expects.",
  );

export const nothingRead = (reader: string, facts: string[]): string =>
  lines(
    `${opening(reader)} returns none of the facts of the model, so nothing would be compared.`,
    `The facts of the model are: ${facts.join(", ")}.`,
    `Return ${joined(facts)} from ${reader}, ${facts.length === 1 ? "as a list" : "each as a list"}.`,
  );

export const parameterWithoutValue = (name: string, parameter: string, offered: string[]): string =>
  lines(
    `${opening(name)} has a parameter "${parameter}", and this step has no value for it.`,
    offered.length === 0 ? "The model offers no values here." : `The model offers here: ${offered.join(", ")}.`,
    offered.length === 0 ? `Remove the parameter "${parameter}" from ${name}.` : `Rename the parameter to ${listed(lowercased(offered))} in ${name}.`,
  );

export function parameterAmbiguous(name: string, parameter: string, competing: string[]): string {
  const spellable = competing.find((one) => IDENTIFIER.test(one));

  return lines(
    `${opening(name)} has a parameter "${parameter}", which fits more than one name of the model.`,
    `The model offers ${joined(competing)}, which read the same without case, "_" and "-".`,
    spellable === undefined
      ? "Rename all but one of them in the model."
      : `Wrap the function so that it names one exactly, ${wrapped([spellable], name)}, or rename one of them in the model.`,
  );
}
