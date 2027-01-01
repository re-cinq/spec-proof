import { createHash } from "node:crypto";

const HASH_LENGTH = 8;
const LIST_MARKER = /^\s*(?:[-*+]|\d+\.)\s+/;
const CODE_SPAN = "`[^`]*`";
const LONE_BACKTICK = "`(?![^`]*`)";
const bracketed = (...inner: string[]): string => String.raw`\[(?:${[String.raw`[^\[\]\\${"`"}]`, String.raw`\\.`, CODE_SPAN, LONE_BACKTICK, ...inner].join("|")})*\]`;
const notALink = (brackets: string): string => String.raw`${brackets}(?!\()`;
const LABEL = bracketed(notALink(bracketed(notALink(bracketed()))));
const BARE_TARGET = String.raw`(?:[^()\s<>\\]|\\\S|\((?:[^()\s<>\\]|\\\S)*\))*`;
const TITLE = String.raw`(?:"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')`;
const TARGET = String.raw`(?:<(?:[^<>\\]|\\.)*>|${BARE_TARGET})(?:\s+${TITLE})?\s*`;
const LINK = String.raw`${LABEL}\(${TARGET}\)`;
const LINK_GROUP = new RegExp(String.raw`\(\s*${LINK}(?:[^()\[\]]*${LINK})*[^()\[\]]*\)`, "g");
const ONLY_PUNCTUATION = /^[\s.,;]*$/;
const CLOSING_LINKS_UP_TO_0_4_3 = /\s*\((?:\s*\[[^\]]*\]\([^)]*\)\s*,?)+\)\s*$/;

/** The line without the groups of links that close it: those after which only punctuation and more groups follow. */
function withoutClosingLinks(line: string): string {
  const groups = [...line.matchAll(LINK_GROUP)].map(({ 0: text, index }) => ({ start: index, end: index + text.length }));
  const lastBeforeWords = groups.findLastIndex(({ end }, position) => !ONLY_PUNCTUATION.test(line.slice(end, groups[position + 1]?.start)));
  const closing = groups[lastBeforeWords + 1];

  return closing === undefined ? line : line.slice(0, closing.start).trimEnd() + line.slice(groups.at(-1)?.end);
}

const withoutMarker = (line: string): string => line.replace(LIST_MARKER, "");

/** A statement as its words: no list marker, and no closing groups of links, which change while the statement does not. */
export const statementWords = (line: string): string => withoutClosingLinks(withoutMarker(line)).trim();

const normalized = (words: string): string => words.toLowerCase().replace(/[^a-z0-9]/g, "");

function hashOf(words: string): string | null {
  const text = normalized(words);

  return text.length < HASH_LENGTH ? null : createHash("sha256").update(text).digest("hex").slice(0, HASH_LENGTH);
}

/** The first 8 hex of sha256 over the words lowercased with all but a-z0-9 removed; null for a line too short to tell apart. */
export const anchorHash = (line: string): string | null => hashOf(statementWords(line));

/**
 * The hash up to version 0.4.3, which took most closing links for words. Models stamped by those versions still cite it.
 * Null for a line of which it covered no more than the present one: where it covered less, the words it left out were never agreed to.
 */
export function outdatedAnchorHash(line: string): string | null {
  const words = withoutMarker(line).replace(CLOSING_LINKS_UP_TO_0_4_3, "");

  return normalized(words).length > normalized(statementWords(line)).length ? hashOf(words) : null;
}

export const isListItem = (line: string): boolean => LIST_MARKER.test(line);
