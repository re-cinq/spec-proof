import { relative } from "node:path";
import type { GivenFact, GivenRule, LeftOutPart, Reasoned, ReplayedReport } from "./replayed-report.js";

const block = (heading: string, lines: string[]): string[] => (lines.length === 0 ? [] : [heading, ...lines]);

const reasonLines = (subject: string, { reasons }: Reasoned): string[] => reasons.map(({ module, why }) => `  ${subject}  ${module}: ${why}`);

const partLines = (parts: LeftOutPart[]): string[] => parts.flatMap((part) => reasonLines(`${part.kind} ${part.name}`, part));

const ruleLine = ({ label, file, line, statements }: GivenRule, folder: string): string => `  ${relative(folder, file)}:${line}  ${label}  ${statements.join(" ")}`.trimEnd();

const factLine = ({ name, file, line, statements }: GivenFact, folder: string): string => `  ${relative(folder, file)}:${line}  ${name}  ${statements.join(" ")}`.trimEnd();

const countLine = (covered: string[], total: number, what: string, leftOut: LeftOutPart[], kind: LeftOutPart["kind"], unexplained: number): string =>
  `${covered.length} of ${total} ${what}, ${leftOut.filter((part) => part.kind === kind).length} left out with a reason, ${unexplained} unexplained`;

export function replayedText(report: ReplayedReport, folder: string): string[] {
  const { rules, replayed, unexplained, facts, compared, unexplainedFacts, leftOutEverywhere, coveredElsewhere, forbiddenCalls } = report;
  const rulesAre = unexplained.length === 1 ? "rule is" : "rules are";
  const factsAre = unexplainedFacts.length === 1 ? "fact is" : "facts are";

  return [
    ...block(
      `${unexplained.length} ${rulesAre} replayed by no test, and no test says why:`,
      unexplained.map((rule) => ruleLine(rule, folder)),
    ),
    ...block(
      `${unexplainedFacts.length} ${factsAre} compared by no test, and no test says why:`,
      unexplainedFacts.map((fact) => factLine(fact, folder)),
    ),
    ...block("Left out by every test that meets it:", partLines(leftOutEverywhere)),
    ...block("Left out by one test and covered by another:", partLines(coveredElsewhere)),
    ...block(
      "Forbidden calls that are not tried:",
      forbiddenCalls.flatMap((call) => reasonLines(call.name, call)),
    ),
    countLine(replayed, rules, "rules replayed", leftOutEverywhere, "rule", unexplained.length),
    ...(facts === 0 ? [] : [countLine(compared, facts, "facts compared", leftOutEverywhere, "fact", unexplainedFacts.length)]),
  ];
}

export const replayedJson = (report: ReplayedReport, folder: string): string => {
  const fromFolder = <Placed extends { file: string }>(placed: Placed): Placed => ({ ...placed, file: relative(folder, placed.file) });

  return JSON.stringify({ ...report, unexplained: report.unexplained.map(fromFolder), unexplainedFacts: report.unexplainedFacts.map(fromFolder) }, null, 2);
};
