import { finding, withoutStrings, type Finding, type MaudeSource, type SourceLine } from "./parse-maude.js";

const MAX_LINE_LENGTH = 120;
const MAX_FILE_LENGTH = 200;
const OUTSIDE_MODULE = new Set(["fmod", "mod", "endfm", "endm", "load"]);

type LineCheck = (line: SourceLine) => string | null;

const LINE_CHECKS: Record<string, LineCheck> = {
  "no-tab": ({ raw }) => (raw.includes("\t") ? "a tab; indent with spaces" : null),
  "no-trailing-space": ({ raw }) => (/[ \t]+$/.test(raw) ? "spaces at the end of the line" : null),
  "line-length": ({ raw }) =>
    raw.length > MAX_LINE_LENGTH ? `${raw.length} characters; break the line at ${MAX_LINE_LENGTH}` : null,
  "comment-space": ({ comment }) =>
    comment !== null && !/^\*\*\*( |$)/.test(comment) ? "put a space after ***" : null,
  "no-block-comment": ({ comment }) =>
    comment !== null && /^\*\*\*\s*\(/.test(comment) ? "*** ( opens a comment that runs over many lines; reword it" : null,
  "comment-marker": ({ code }) => (/(^|\s)---/.test(withoutStrings(code)) ? "write comments with ***, not ---" : null),
};

function lineFindings(source: MaudeSource): Finding[] {
  return source.lines.flatMap((line) =>
    Object.entries(LINE_CHECKS).flatMap(([rule, check]) => {
      const message = check(line);

      return message === null ? [] : [finding({ file: source.file, line: line.number }, rule, message)];
    }),
  );
}

function fileFindings(source: MaudeSource): Finding[] {
  const length = source.text.trimEnd().split("\n").length;
  const first = { file: source.file, line: 1 };
  const last = { file: source.file, line: source.lines.length };

  return [
    ...(source.text.startsWith("*** ") ? [] : [finding(first, "file-comment", "start the file with a *** line saying what it holds")]),
    ...(source.text.endsWith("\n") && !source.text.endsWith("\n\n")
      ? []
      : [finding(last, "final-newline", "end the file with exactly one newline")]),
    ...(length <= MAX_FILE_LENGTH
      ? []
      : [
          finding(
            { file: source.file, line: MAX_FILE_LENGTH + 1 },
            "file-length",
            `${length} lines; a file holds ${MAX_FILE_LENGTH} at most: move a section of the spec into a file of its own and include it`,
          ),
        ]),
  ];
}

const indentOf = (raw: string): number => raw.length - raw.trimStart().length;

function indentFindings(source: MaudeSource): Finding[] {
  const wanted = new Map(
    source.statements.map((statement) => [
      statement.line,
      statement.module === null || OUTSIDE_MODULE.has(statement.keyword) ? 0 : 2,
    ]),
  );

  return source.lines
    .filter(({ code }) => code.trim() !== "")
    .flatMap((line) => {
      const start = wanted.get(line.number);
      const indent = indentOf(line.raw);
      const at = { file: source.file, line: line.number };

      if (start === undefined) {
        return indent >= 4 ? [] : [finding(at, "indent", "a line that continues a statement is indented by 4 spaces or more")];
      }

      return indent === start ? [] : [finding(at, "indent", `a statement here starts at ${start} spaces, not ${indent}`)];
    });
}

export const formatFindings = (source: MaudeSource): Finding[] => [
  ...lineFindings(source),
  ...fileFindings(source),
  ...indentFindings(source),
];
