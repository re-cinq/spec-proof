import { relative } from "node:path";
import type { MutantsReport } from "./run-mutants.js";

const SHOWN_CHARACTERS = 100;

const oneLine = (statement: string): string => (statement.length > SHOWN_CHARACTERS ? statement.slice(0, SHOWN_CHARACTERS) : statement);

export function mutantsText({ mutants, counts }: MutantsReport, folder: string): string[] {
  const survivors = mutants.filter(({ outcome }) => outcome === "survived").map(({ file, line, kind, original }) => `${relative(folder, file)}:${line}  ${kind}  ${oneLine(original)}`);
  const left = counts.leftOut > 0 ? [`${counts.leftOut} more mutants left out by --limit`] : [];

  return [...survivors, ...left, `${counts.mutants} mutants: ${counts.killed} killed, ${counts.survived} survived, ${counts.equivalent} equivalent, ${counts.invalid} invalid`];
}

export const mutantsJson = ({ mutants, counts }: MutantsReport, folder: string): string =>
  JSON.stringify({ mutants: mutants.map((mutant) => ({ ...mutant, file: relative(folder, mutant.file) })), counts }, null, 2);
