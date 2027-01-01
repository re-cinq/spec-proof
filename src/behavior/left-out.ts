import type { Problem } from "./check-table.js";
import { leftOutUnknown, leftOutUnused, leftOutWithoutReason, ruleNotLeftOut } from "./messages.js";
import type { ModelSteps } from "./steps-of.js";

/** What the tests do not compare, each entry with the reason. */
export interface LeftOut {
  facts?: Record<string, string>;
  rules?: Record<string, string>;
  forbiddenCalls?: Record<string, string>;
}

export const leftOutKey = (kind: keyof LeftOut, name: string): string => `leftOut.${kind}.${name}`;

/** Every mistake in leftOut that can be seen before one step runs, each under the key it is about. */
export function leftOutProblems(model: ModelSteps, table: Record<string, unknown>, leftOut: LeftOut, readable: string[], rulesTested: boolean): Problem[] {
  const rules = [...model.rules.map(({ label }) => label), ...model.neverFired];
  const known: Record<keyof LeftOut, string[]> = { facts: model.facts, rules, forbiddenCalls: rules };
  const accepted = { ...known, facts: readable };
  const mistakeIn = (kind: keyof LeftOut, name: string, why: unknown): string | undefined => {
    if (!accepted[kind].includes(name)) {
      return leftOutUnknown(kind, name, known[kind]);
    }
    if (typeof why !== "string" || why.trim() === "") {
      return leftOutWithoutReason(kind, name);
    }
    if (!rulesTested) {
      return leftOutUnused(kind, name);
    }

    return kind === "rules" && Object.hasOwn(table, name) ? ruleNotLeftOut(name) : undefined;
  };

  return (Object.keys(known) as Array<keyof LeftOut>).flatMap((kind) =>
    Object.entries(leftOut[kind] ?? {}).flatMap(([name, why]) => {
      const message = mistakeIn(kind, name, why);

      return message === undefined ? [] : [{ key: leftOutKey(kind, name), message }];
    }),
  );
}
