import { createHash } from "node:crypto";

const HASH_LENGTH = 8;
const LIST_MARKER = /^\s*(?:[-*+]|\d+\.)\s+/;
const TRAILING_LINKS = /\s*\((?:\s*\[[^\]]*\]\([^)]*\)\s*,?)+\)\s*$/;

/** A statement as its words: no list marker, and no closing group of links, which change while the statement does not. */
export const statementWords = (line: string): string => line.replace(LIST_MARKER, "").replace(TRAILING_LINKS, "").trim();

const normalized = (words: string): string => words.toLowerCase().replace(/[^a-z0-9]/g, "");

/** The first 8 hex of sha256 over the words lowercased with all but a-z0-9 removed; null for a line too short to tell apart. */
export function anchorHash(line: string): string | null {
  const text = normalized(statementWords(line));

  return text.length < HASH_LENGTH ? null : createHash("sha256").update(text).digest("hex").slice(0, HASH_LENGTH);
}

export const isListItem = (line: string): boolean => LIST_MARKER.test(line);
