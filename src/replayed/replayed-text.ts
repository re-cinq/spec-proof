import { relative } from "node:path";
import type { GivenRule, LeftOutPart, Reasoned, ReplayedReport } from "./replayed-report.js";

const block = (heading: string, lines: string[]): string[] => (lines.length === 0 ? [] : [heading, ...lines]);

const reasonLines = (subject: string, { reasons }: Reasoned): string[] => reasons.map(({ module, why }) => `  ${subject}  ${module}: ${why}`);

const partLines = (parts: LeftOutPart[]): string[] => parts.flatMap((part) => reasonLines(`${part.kind} ${part.name}`, part));

const ruleLine = ({ label, file, line, statements }: GivenRule, folder: string): string => `  ${relative(folder, file)}:${line}  ${label}  ${statements.join(" ")}`.trimEnd();

export function replayedText({ rules, replayed, unexplained, leftOutEverywhere, coveredElsewhere, forbiddenCalls }: ReplayedReport, folder: string): string[] {
  const rulesAre = unexplained.length === 1 ? "rule is" : "rules are";
  const leftOutRules = leftOutEverywhere.filter(({ kind }) => kind === "rule").length;

  return [
    ...block(
      `${unexplained.length} ${rulesAre} replayed by no test, and no test says why:`,
      unexplained.map((rule) => ruleLine(rule, folder)),
    ),
    ...block("Left out by every test that meets it:", partLines(leftOutEverywhere)),
    ...block("Left out by one test and covered by another:", partLines(coveredElsewhere)),
    ...block(
      "Forbidden calls that are not tried:",
      forbiddenCalls.flatMap((call) => reasonLines(call.name, call)),
    ),
    `${replayed.length} of ${rules} rules replayed, ${leftOutRules} left out with a reason, ${unexplained.length} unexplained`,
  ];
}

export const replayedJson = (report: ReplayedReport, folder: string): string =>
  JSON.stringify({ ...report, unexplained: report.unexplained.map((rule) => ({ ...rule, file: relative(folder, rule.file) })) }, null, 2);
