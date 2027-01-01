import { statedByExampleOnly, type LeftOutStatement, type LinkReport } from "./link-spec.js";

function leftOutText(leftOut: LeftOutStatement[]): string[] {
  if (leftOut.length === 0) return [];
  const heading = leftOut.length === 1 ? "1 statement is left out of the model, for the reason given:" : `${leftOut.length} statements are left out of the model, each for the reason given:`;

  return [heading, ...leftOut.map(({ file, line, spec, words, reason }) => `  ${spec.file}:${spec.line}  "${words}"  ${file}:${line}  ${reason}`)];
}

/** The lines `spec-proof links` prints for a report. */
export function linksText(report: LinkReport): string[] {
  const examples = statedByExampleOnly(report.links);
  const unstamped = report.withoutModelStamp ?? 0;
  const linked = `${report.links.length} statements linked${report.leftOut.length > 0 ? `, ${report.leftOut.length} left out` : ""}`;

  return [
    ...report.links.map(({ statement, spec, model }) => `${statement}  ${spec.file}:${spec.line}  ${model.file}:${model.line}  ${[...model.rules, ...model.operators].join(" ")}`),
    ...report.problems.map(({ file, line, rule, message }) => `${file}:${line}  ${rule}  ${message}`),
    ...(examples.length > 0 ? [`${examples.length} statements stated by an example alone, which no other spec can break: ${examples.join(" ")}`] : []),
    ...(report.unclaimed ?? []).map(({ file, statements }) => `${file}  ${statements} statements in sections no model given claims`),
    ...(unstamped > 0 ? [`${unstamped} statements carry no model stamp`] : []),
    ...leftOutText(report.leftOut),
    report.problems.length === 0 ? linked : `${report.problems.length} to fix`,
  ];
}
