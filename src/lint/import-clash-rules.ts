import { equationsOf, statementsOf } from "./declarations.js";
import { finding, type Finding, type MaudeSource } from "./parse-maude.js";

const SPEC_OF_STATEMENT = /^(?:holds|promise)\("([^":]+):/;

const specsStatedIn = (sources: MaudeSource[]) =>
  equationsOf(statementsOf(sources)).flatMap(({ statement, left }) => {
    const spec = SPEC_OF_STATEMENT.exec(left)?.[1];

    return spec === undefined ? [] : [{ spec, statement }];
  });

/** A spec of the project that states under the name of an imported spec: a report could not tell whose statement broke. */
export function importClashFindings(own: MaudeSource[], imported: MaudeSource[]): Finding[] {
  const importedSpecs = new Map(specsStatedIn(imported).map(({ spec, statement }) => [spec, statement.file]));
  const reported = new Set<string>();

  return specsStatedIn(own).flatMap(({ spec, statement }) => {
    const from = importedSpecs.get(spec);
    const key = `${statement.file} ${spec}`;

    if (from === undefined || reported.has(key)) {
      return [];
    }
    reported.add(key);

    return [finding(statement, "import-clash", `${spec} is also the name of an imported spec (${from}): rename this spec, so a report can tell whose statement it names`)];
  });
}
