import { anchorHash, isListItem, outdatedAnchorHash, statementWords } from "./anchor-hash.js";
import type { Hunk } from "./spec-history.js";

export type SpecEdit = { kind: "reworded"; oldLine: number; oldWords: string; newLine: number } | { kind: "removed"; oldLine: number; oldWords: string };

const wordSet = (words: string): Set<string> => new Set(words.toLowerCase().match(/[a-z0-9]+/g) ?? []);

/** The share of all the words of two texts that both hold, Jaccard over lower-case letters and digits. */
export function overlap(left: string, right: string): number {
  const [leftWords, rightWords] = [wordSet(left), wordSet(right)];
  const shared = [...leftWords].filter((word) => rightWords.has(word)).length;
  const union = leftWords.size + rightWords.size - shared;

  return union === 0 ? 0 : shared / union;
}

const REWORDED_OVERLAP_WITH_OLD_LINE = 0.5;

const statementLines = (lines: string[], start: number, count: number): number[] =>
  Array.from({ length: count }, (_, index) => start + index).filter((line) => isListItem(lines[line - 1] ?? "") && anchorHash(lines[line - 1] ?? ""));

export interface EditQuestion {
  hash: string;
  /** the spec at the commit and now, fenced code blocks already emptied */
  oldLines: string[];
  newLines: string[];
  hunks: Hunk[];
  /** hashes some tag already links, which no rewording can be taken to have produced */
  citedHashes: Set<string>;
}

/** What became of the line that carried a hash at the commit: the statement it was reworded into, or removed. Null when the diff does not say. */
export function editOf({ hash, oldLines, newLines, hunks, citedHashes }: EditQuestion): SpecEdit | null {
  const oldIndex = oldLines.findIndex((text) => anchorHash(text) === hash || outdatedAnchorHash(text) === hash);
  const oldLine = oldIndex + 1;
  const hunk = hunks.find(({ oldStart, oldCount }) => oldLine >= oldStart && oldLine < oldStart + oldCount);

  if (oldIndex < 0 || hunk === undefined) return null;
  const oldWords = statementWords(oldLines[oldIndex] ?? "");
  const removed: SpecEdit = { kind: "removed", oldLine, oldWords };
  const oldSide = statementLines(oldLines, hunk.oldStart, hunk.oldCount);
  const newSide = statementLines(newLines, hunk.newStart, hunk.newCount);
  const position = oldSide.indexOf(oldLine);

  if (newSide.length === 0) return removed;
  if (newSide.length === oldSide.length && position >= 0) return { kind: "reworded", oldLine, oldWords, newLine: newSide[position] ?? 0 };

  const [closest] = newSide
    .filter((line) => !citedHashes.has(anchorHash(newLines[line - 1] ?? "") ?? ""))
    .map((line) => ({ line, score: overlap(oldWords, statementWords(newLines[line - 1] ?? "")) }))
    .sort((left, right) => right.score - left.score);

  return closest && closest.score >= REWORDED_OVERLAP_WITH_OLD_LINE ? { kind: "reworded", oldLine, oldWords, newLine: closest.line } : removed;
}
