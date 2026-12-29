import { basename } from "node:path";
import { MANY, type FileName, type Kind, belongsTo, kindFile, partFile, samePath } from "./file-kind.js";
import { finding, type Finding, type MaudeSource } from "./parse-maude.js";

const INCLUSION = /^(?:including|protecting|extending|inc|pr|ex)\s+(.+?)\s+\.$/;

export interface Named {
  source: MaudeSource;
  name: FileName;
}

export interface KindFile extends Named {
  kind: Kind;
}

const firstModule = ({ statements }: MaudeSource): { name: string; line: number } | undefined => {
  const [declaration] = statements.filter(({ keyword }) => keyword === "fmod" || keyword === "mod");

  return declaration?.module ? { name: declaration.module, line: declaration.line } : undefined;
};

const includedBy = ({ statements }: MaudeSource): string[] =>
  statements.flatMap(({ text }) => (INCLUSION.exec(text)?.[1] ?? "").split(/\s*\+\s*/).filter(Boolean));

const samePart = (one: FileName, other: FileName): boolean => samePath(one.folder, other.folder) && one.part === other.part;

function sittingFindings(sitting: KindFile, part: Named, siblings: KindFile[]): Finding[] {
  const own = firstModule(sitting.source);
  const partModule = firstModule(part.source);

  if (own === undefined || partModule === undefined) {
    return [];
  }
  const accepted = [partModule.name, ...siblings.flatMap(({ source }) => firstModule(source)?.name ?? [])];
  const expected = `${partModule.name}-${sitting.kind.toUpperCase()}`;
  const at = { file: sitting.source.file, line: own.line };

  return [
    ...(includedBy(sitting.source).some((name) => accepted.includes(name))
      ? []
      : [finding(at, "kind-partner", `${own.name} does not include ${partModule.name}, the module of its part: add including ${partModule.name} .`)]),
    ...(own.name === expected
      ? []
      : [finding(at, "kind-partner", `${own.name} is the module of a ${sitting.kind} file: name it ${expected}, the module of its part and the kind`)]),
  ];
}

function standingFindings(part: Named, kindFiles: KindFile[]): Finding[] {
  return kindFiles.flatMap(({ kind, name }) =>
    part.source.statements
      .filter((statement) => belongsTo(statement) === kind)
      .map((statement) => finding(statement, "kind-partner", `the ${MANY[kind]} of ${name.part} live in ${basename(kindFile(name, kind))}`)),
  );
}

export function partnerFindings(named: Named[], kinded: KindFile[], existsOnDisk: (file: string) => boolean): Finding[] {
  return kinded.flatMap((sitting) => {
    const part = named.find(({ name }) => name.extensions.length === 0 && samePart(name, sitting.name));

    if (part === undefined) {
      return existsOnDisk(partFile(sitting.name))
        ? []
        : [
            finding(
              { file: sitting.source.file, line: 1 },
              "kind-partner",
              `a ${sitting.kind} file belongs to a part: ${sitting.name.part}.maude is neither among the files nor beside this one`,
            ),
          ];
    }
    const siblings = kinded.filter((other) => other !== sitting && samePart(other.name, sitting.name));

    return sittingFindings(sitting, part, siblings);
  });
}

export function standingStatementFindings(named: Named[], kinded: KindFile[]): Finding[] {
  return named
    .filter(({ name }) => name.extensions.length === 0)
    .flatMap((part) => standingFindings(part, kinded.filter(({ name }) => samePart(name, part.name))));
}
