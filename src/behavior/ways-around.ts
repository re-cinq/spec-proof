import type { PlainState } from "./plain-value.js";
import { toldCall, type ModelSteps, type RuleCall, type Step } from "./steps-of.js";

const placeIn = (start: string, path: RuleCall[]): string => `${start} ${path.map(toldCall).join(", ")}`;

/** The state each step starts from. */
export function statesBefore({ states }: Pick<ModelSteps, "states">): (step: Step) => PlainState {
  const stateAt = new Map(states.map(({ start, path, state }) => [placeIn(start, path), state]));

  return ({ start, path }) => stateAt.get(placeIn(start, path.slice(0, -1))) ?? {};
}

/** For every state, a shortest way there by usable rules alone. A step's expected state and the reached state are one object, so the object tells the states apart. */
function usableWays({ states, steps }: ModelSteps, before: (step: Step) => PlainState, usable: (rule: string) => boolean): Map<PlainState, RuleCall[]> {
  const stepsFrom = new Map<PlainState, Step[]>();
  const ways = new Map<PlainState, RuleCall[]>(states.filter(({ path }) => path.length === 0).map(({ state }) => [state, []]));

  steps
    .filter(({ path }) => usable(path.at(-1)?.rule ?? ""))
    .forEach((step) => {
      const from = stepsFrom.get(before(step)) ?? [];

      from.push(step);
      stepsFrom.set(before(step), from);
    });
  ways.forEach((way, state) =>
    (stepsFrom.get(state) ?? []).filter(({ expected }) => !ways.has(expected)).forEach(({ path, expected }) => ways.set(expected, [...way, ...path.slice(-1)])),
  );

  return ways;
}

/** The model with another way to each state whose shortest one needs a rule that is not usable, where usable rules lead there too. */
export function aroundUnusable(model: ModelSteps, usable: (rule: string) => boolean): ModelSteps {
  const before = statesBefore(model);
  const ways = usableWays(model, before, usable);
  const wayTo = (state: PlainState, path: RuleCall[]): RuleCall[] => (path.every(({ rule }) => usable(rule)) ? path : (ways.get(state) ?? path));
  const along = <Walked extends { path: RuleCall[]; told: string }>(walked: Walked, path: RuleCall[]): Walked => ({ ...walked, path, told: path.map(toldCall).join(", ") });

  return {
    ...model,
    states: model.states.map((reached) => along(reached, wayTo(reached.state, reached.path))),
    steps: model.steps.map((step) => along(step, [...wayTo(before(step), step.path.slice(0, -1)), ...step.path.slice(-1)])),
  };
}
