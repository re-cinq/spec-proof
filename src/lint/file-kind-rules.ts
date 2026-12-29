import { basename } from "node:path";
import { MANY, ONE, type Belongs, type FileName, type Kind, belongsTo, fileNameOf, kindOfFile } from "./file-kind.js";
import { partnerFindings, standingStatementFindings } from "./file-kind-partner-rules.js";
import { finding, type Finding, type MaudeSource, type Statement } from "./parse-maude.js";

const KIND_LIST = "the kinds are rules, statements, words and worlds";

function nameFindings(source: MaudeSource, name: FileName): Finding[] {
  const at = { file: source.file, line: 1 };

  if (name.extensions.length === 0 || kindOfFile(name) !== null) {
    return [];
  }
  if (name.extensions.length > 1) {
    return [
      finding(at, "file-kind", `${basename(source.file)} has more than one extension: a file is <part>.maude or <part>.<kind>.maude, ${KIND_LIST}`),
    ];
  }

  return [
    finding(
      at,
      "file-kind",
      `.${name.extensions[0]} is not a file kind: ${KIND_LIST}; rename the file ${name.part}.<kind>.maude, or keep its content in ${name.part}.maude`,
    ),
  ];
}

const declarationNoun = ({ keyword }: Statement): string => (keyword.startsWith("sub") ? "a subsort" : keyword.startsWith("sort") ? "a sort" : "a constructor");

function misplacedFinding(statement: Statement, belongs: Belongs, kind: Kind, part: string): Finding[] {
  if (belongs === kind) {
    return [];
  }
  if (belongs === "logic-declaration") {
    return [finding(statement, "kind-content", `${declarationNoun(statement)} in a ${kind} file: it is logic, which lives in ${part}.maude`)];
  }

  return [finding(statement, "kind-content", `${ONE[belongs]} in a ${kind} file: move it to ${part}.${belongs}.maude or ${part}.maude`)];
}

function contentFindings(source: MaudeSource, kind: Kind, part: string): Finding[] {
  const belonging = source.statements.flatMap((statement) => {
    const belongs = belongsTo(statement);

    return belongs === null ? [] : [{ statement, belongs }];
  });
  const empty = belonging.some(({ belongs }) => belongs === kind)
    ? []
    : [finding({ file: source.file, line: 1 }, "kind-content", `a ${kind} file holds ${MANY[kind]}, and this one holds none: put ${MANY[kind]} here, or delete the file`)];

  return [...belonging.flatMap(({ statement, belongs }) => misplacedFinding(statement, belongs, kind, part)), ...empty];
}

export function fileKindFindings(sources: MaudeSource[], existsOnDisk: (file: string) => boolean): Finding[] {
  const named = sources.map((source) => ({ source, name: fileNameOf(source.file) }));
  const kinded = named.flatMap(({ source, name }) => {
    const kind = kindOfFile(name);

    return kind === null ? [] : [{ source, name, kind }];
  });

  return [
    ...named.flatMap(({ source, name }) => nameFindings(source, name)),
    ...kinded.flatMap(({ source, name, kind }) => contentFindings(source, kind, name.part)),
    ...partnerFindings(named, kinded, existsOnDisk),
    ...standingStatementFindings(named, kinded),
  ];
}
