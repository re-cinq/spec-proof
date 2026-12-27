import { readFileSync, writeFileSync } from "node:fs";
import { parseMaude } from "../lint/parse-maude.js";
import { HEADING, linkSpec, opens, proseOf, sectionLines, specTagOf, stampedModel, type LinkOptions, type LinkReport } from "./link-spec.js";

interface Part {
  file: string;
  report: LinkReport;
}

const withoutLines = (text: string, lines: number[]): string =>
  text
    .split("\n")
    .filter((_, index) => !lines.includes(index + 1))
    .join("\n");

const headingTitle = (line: string): string => (HEADING.exec(line)?.[2] ?? "").trim();

/** The heading a part's claim was renamed to, when its linked statements say so without doubt. */
function renamedClaim(part: Part, partsOfSpec: Part[]): { line: number; missing: string; heading: string } | null {
  const tag = specTagOf(parseMaude(part.file, readFileSync(part.file, "utf8")));
  const specLines = proseOf(readFileSync(part.report.specFile ?? "", "utf8").split("\n"));
  const missing = (tag?.sections ?? []).filter((section) => sectionLines(specLines, section) === null);
  const own = new Set((tag?.sections ?? []).flatMap((section) => sectionLines(specLines, section) ?? []));
  const headingOf = (line: number): number => specLines.findLastIndex((text, index) => index < line && HEADING.test(text));
  const headings = new Set(part.report.links.filter(({ spec }) => !own.has(spec.line)).map(({ spec }) => headingOf(spec.line - 1)));
  const [heading] = [...headings];
  const title = headingTitle(specLines[heading ?? -1] ?? "");
  const claimedByAPart = partsOfSpec
    .flatMap((each) => specTagOf(parseMaude(each.file, readFileSync(each.file, "utf8")))?.sections ?? [])
    .some((section) => opens(title, section));
  const writable = title !== "" && !/[,+]/.test(title);

  return missing.length === 1 && headings.size === 1 && heading !== undefined && heading >= 0 && writable && !claimedByAPart ? { line: tag?.line ?? 0, missing: missing[0] ?? "", heading: title } : null;
}

function rewriteClaim(file: string, { line, missing, heading }: { line: number; missing: string; heading: string }): void {
  const lines = readFileSync(file, "utf8").split("\n");

  lines[line - 1] = (lines[line - 1] ?? "").replace(missing.replaceAll(" ", "+"), heading.replaceAll(" ", "+"));
  writeFileSync(file, lines.join("\n"));
}

/** What links --fix settles without judgement: hashes stamped, tags of statements that are gone and model nothing deleted, a claim of a renamed heading followed. */
export function fixModels(modelFiles: string[], options: LinkOptions = {}): void {
  for (const file of modelFiles) {
    writeFileSync(file, stampedModel(file));
    const removed = linkSpec(file, options).problems.filter(({ fixable }) => fixable).map(({ line }) => line);

    writeFileSync(file, withoutLines(readFileSync(file, "utf8"), removed));
  }
  const parts = modelFiles.map((file): Part => ({ file, report: linkSpec(file, options) }));

  for (const part of parts.filter(({ report }) => report.problems.some(({ rule }) => rule === "section-missing"))) {
    const renamed = renamedClaim(part, parts.filter(({ report }) => report.specFile === part.report.specFile));

    if (renamed) {
      rewriteClaim(part.file, renamed);
    }
  }
}
