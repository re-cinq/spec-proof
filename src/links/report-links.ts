import { statedByExampleOnly, type LinkReport } from "./link-spec.js";

/** The lines `spec-proof links` prints for a report. */
export function linksText(report: LinkReport): string[] {
  const examples = statedByExampleOnly(report.links);
  const unstamped = report.withoutModelStamp ?? 0;

  return [
    ...report.links.map(({ statement, spec, model }) => `${statement}  ${spec.file}:${spec.line}  ${model.file}:${model.line}  ${[...model.rules, ...model.operators].join(" ")}`),
    ...report.problems.map(({ file, line, rule, message }) => `${file}:${line}  ${rule}  ${message}`),
    ...(examples.length > 0 ? [`${examples.length} statements stated by an example alone, which no other spec can break: ${examples.join(" ")}`] : []),
    ...(report.unclaimed ?? []).map(({ file, statements }) => `${file}  ${statements} statements in sections no model given claims`),
    ...(unstamped > 0 ? [`${unstamped} statements carry no model stamp`] : []),
    report.problems.length === 0 ? `${report.links.length} statements linked` : `${report.problems.length} to fix`,
  ];
}
