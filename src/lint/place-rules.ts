import { statementsOf } from "./declarations.js";
import { finding, where, type Finding, type MaudeSource, type Statement } from "./parse-maude.js";

interface Place {
  place: string;
  as: string;
  at: Statement;
}

const PLACED = /,\s*"(slot|within)"\s*,\s*/g;

/** The text of one argument, up to the comma or bracket that ends it at its own depth. */
function argumentAt(text: string, start: number): string {
  let depth = 0;
  let quoted = false;

  for (let index = start; index < text.length; index += 1) {
    const character = text[index];

    if (character === '"') quoted = !quoted;
    if (quoted) continue;
    if (character === "(") depth += 1;
    if (character === ")" && depth === 0) return text.slice(start, index);
    if (character === ")") depth -= 1;
    if (character === "," && depth === 0) return text.slice(start, index);
  }

  return text.slice(start);
}

const placesOf = (statements: Statement[]): Place[] =>
  statements.flatMap((statement) =>
    [...statement.text.matchAll(PLACED)].map((match) => ({
      place: argumentAt(statement.text, match.index + match[0].length).replace(/\s+/g, " ").trim(),
      as: match[1] ?? "",
      at: statement,
    })),
  );

/** Only a slot is exclusive, so a part put within a place another statement fills as a slot never conflicts with it. */
export function placeFindings(sources: MaudeSource[]): Finding[] {
  const places = placesOf(statementsOf(sources));
  const slots = new Map(places.filter(({ as }) => as === "slot").map((slot) => [slot.place, slot] as const));

  return places
    .filter(({ as, place }) => as === "within" && slots.has(place))
    .map(({ place, at }) =>
      finding(
        at,
        "place-slot-and-within",
        `${place} is a slot at ${where(slots.get(place)?.at ?? at)}; say "slot" here as well, or the check never compares the two parts`,
      ),
    );
}
