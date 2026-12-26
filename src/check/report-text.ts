import type { Judgement, Pass, Report } from "./check-spec.js";

const PASSES: Pass[] = ["scenarios", "rules", "agreement", "holes", "amendments", "promises"];
const LOUD = new Set(["fails", "conflict", "amends", "breaks", "hole", "unneeded", "dead"]);

function judgementLines({ verdict, subject, by, detail, start, path, reaches, story }: Judgement): string[] {
  const word = (LOUD.has(verdict) ? verdict.toUpperCase() : verdict).padEnd(9);
  const notes = [by ? `amended by ${by}` : "", detail ?? "", start && path ? `from ${start}` : ""].filter(Boolean);

  return [
    `  ${word} ${subject}${notes.length > 0 ? ` (${notes.join("; ")})` : ""}`,
    ...(path ? [`      ${path.join(" > ")}`] : []),
    ...(reaches ? [`      reaches: ${reaches}`] : []),
    ...(story ?? []).map((line) => `      | ${line}`),
  ];
}

/** The report as a person reads it: one section per pass, one line per judgement, the trace and the story under a finding. */
export function reportText({ checked, walked, judgements, toSettle }: Report): string[] {
  return [
    `check of ${checked}`,
    ...walked.map(({ start, states }) => `  walked    ${start}: ${states} states`),
    ...PASSES.flatMap((pass) => {
      const lines = judgements.filter((judgement) => judgement.pass === pass).flatMap(judgementLines);

      return lines.length > 0 ? [pass, ...lines] : [];
    }),
    toSettle === 0 ? "nothing to settle" : `${toSettle} to settle`,
  ];
}
