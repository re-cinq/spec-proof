import { entriesOf, sameBag, type PlainState } from "./plain-value.js";
import { toldCall, type ModelSteps, type Step } from "./steps-of.js";

export const changedBy = (before: PlainState, after: PlainState): string[] =>
  [...new Set([...Object.keys(before), ...Object.keys(after)])].filter((fact) => !sameBag(entriesOf(before, fact), entriesOf(after, fact)));

/** From a step to the state the model is in right before its last call. */
export function statesBefore(model: ModelSteps): (step: Step) => PlainState {
  const stateAt = new Map(model.states.map(({ start, told, state }) => [`${start} ${told}`, state]));

  return ({ start, path }) => stateAt.get(`${start} ${path.slice(0, -1).map(toldCall).join(", ")}`) ?? {};
}
