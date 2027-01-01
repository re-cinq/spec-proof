import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { rulesOf, operatorsOf } from "../lint/declarations.js";
import { parseMaude, type MaudeSource, type SourceLine, type Statement } from "../lint/parse-maude.js";
import { anchorHash, isListItem, outdatedAnchorHash, statementWords } from "./anchor-hash.js";
import { editOf, overlap } from "./spec-edit.js";
import { specHistory } from "./spec-history.js";

export interface Link {
  statement: string;
  words: string;
  spec: { file: string; line: number; hash: string };
  model: { file: string; line: number; kinds: Kind[]; rules: string[]; operators: string[] };
}

export type Kind = "rule" | "invariant" | "promise" | "example" | "saying" | "effect";

const KINDS: Array<[Kind, RegExp]> = [
  ["rule", /^c?rl\b/],
  ["invariant", /^c?eq holds\("/],
  ["promise", /^c?eq promise\("/],
  ["example", /^c?eq scenario\("/],
  ["saying", /\b(?:says|shows|answers)\("/],
  ["effect", /^(?:op|ceq|eq)\b/],
];

export interface LinkProblem {
  file: string;
  line: number;
  rule: string;
  message: string;
  /** the statement an untagged-name or an outdated-hash problem is about, or the hash of the line an unmodelled-statement problem is about */
  about?: string;
  /** links --fix settles this problem without judgement */
  fixable?: true;
}

export interface LeftOutStatement {
  /** the model file of the @skip */
  file: string;
  line: number;
  spec: { file: string; line: number };
  words: string;
  reason: string;
}

export interface LinkReport {
  links: Link[];
  /** the hashes of the statements the model leaves out on purpose */
  skipped: string[];
  leftOut: LeftOutStatement[];
  /** the spec the model states, when it names one that exists */
  specFile?: string;
  /** the statements of that spec this model answers for: its list items, or those of the sections it claims */
  claimed?: number[];
  /** per spec, how many statements sit in sections no model given claims */
  unclaimed?: Array<{ file: string; statements: number }>;
  /** the lines of the spec a tag was reported reworded onto, or cites by an outdated hash: the one edit is told once, so these are not also unmodelled */
  rewordedLines?: number[];
  /** how many linked statements carry no model stamp */
  withoutModelStamp?: number;
  problems: LinkProblem[];
}

export interface Tag {
  line: number;
  id: string;
  anchor: string | null;
  modelHash: string | null;
  words: string;
}

const SPEC_TAG = /^\*\*\* @spec (\S+) ([^\s#]+)(?:#(\S+))?$/;
export const HEADING = /^(#{1,6})\s+(.*)$/;
export const STMT_TAG = /^\*\*\* @stmt (\S+)(?: @(\S+))?(?: =([0-9a-f]{8}))?(?: (.*))?$/;
const SKIP_TAG = /^\*\*\* @skip @(\S+) (.+)$/;
const LINE_ANCHOR = /^L(\d+)$/;
const HASH_ANCHOR = /^[0-9a-f]{8}$/;

const FENCE = /^\s{0,3}(`{3,}|~{3,})(.*)$/;

/** The lines of a spec with every fenced code block, fences included, emptied: what is left is the spec's own text. */
export function proseOf(lines: string[]): string[] {
  let open: string | null = null;

  return lines.map((text) => {
    const [, fence = "", rest = ""] = FENCE.exec(text) ?? [];

    if (open === null) {
      open = fence === "" ? null : fence;

      return fence === "" ? text : "";
    }
    if (fence.startsWith(open[0] ?? "") && fence.length >= open.length && rest.trim() === "") {
      open = null;
    }

    return "";
  });
}

const commentOf = (line: SourceLine): string => (line.code.trim() === "" ? (line.comment ?? "") : "");

export const tagsOf = (source: MaudeSource): Tag[] =>
  source.lines.flatMap((line) => {
    const [, id, anchor, modelHash, words] = STMT_TAG.exec(commentOf(line)) ?? [];

    return id ? [{ line: line.number, id, anchor: anchor ?? null, modelHash: modelHash ?? null, words: words ?? "" }] : [];
  });

/** The Maude statements under a tag, and under the tags that follow it directly, up to the next blank line. */
function statementsUnder(tag: Tag, source: MaudeSource): Statement[] {
  const after = source.lines.slice(tag.line);
  const firstCode = after.findIndex((line) => line.code.trim() !== "" || line.raw.trim() === "");
  const blank = after.findIndex((line, index) => index >= firstCode && line.raw.trim() === "");
  const last = blank < 0 ? source.lines.length : tag.line + blank;

  return source.statements.filter((statement) => statement.line > tag.line && statement.line <= last);
}

/** The first 8 hex of sha256 over the model text a tag covers, comments removed and whitespace runs collapsed. */
export const modelHashOf = (tag: Tag, source: MaudeSource): string =>
  createHash("sha256")
    .update(statementsUnder(tag, source).filter(({ keyword }) => !/^end(?:f?m)$/.test(keyword)).map(({ text }) => text).join(" ").replace(/\s+/g, " ").trim())
    .digest("hex")
    .slice(0, 8);

/** What a tag covers: the statements under it, and under the tags that follow it directly, up to the next blank line. */
function coveredBy(tag: Tag, source: MaudeSource): Pick<Link["model"], "kinds" | "rules" | "operators"> {
  const covered = statementsUnder(tag, source);
  const kindOf = (text: string): Kind[] => KINDS.flatMap(([kind, pattern]) => (pattern.test(text) ? [kind] : [])).slice(0, 1);

  return {
    kinds: [...new Set(covered.flatMap(({ text }) => kindOf(text)))],
    rules: rulesOf(covered).flatMap(({ label }) => label ?? []),
    operators: operatorsOf(covered).map(({ name }) => name),
  };
}

const problem = (file: string, line: number, rule: string, message: string, about?: string): LinkProblem => ({
  file,
  line,
  rule,
  message,
  ...(about === undefined ? {} : { about }),
});

const REWORDED_OVERLAP = 0.6;

/** The statement line no other tag links whose words come closest to the tag's, when they come close enough. */
function rewordedLine(words: string, specLines: string[], citedHashes: Set<string>): number | null {
  const candidates = specLines.flatMap((text, index) => {
    const hash = anchorHash(text);

    return isListItem(text) && hash && !citedHashes.has(hash) ? [{ line: index + 1, score: overlap(words, statementWords(text)) }] : [];
  });
  const best = candidates.sort((left, right) => right.score - left.score)[0];

  return best && best.score >= REWORDED_OVERLAP ? best.line : null;
}

const standingUnder = (model: Pick<Link["model"], "rules" | "operators">): string =>
  [model.rules.length > 0 ? `the rules ${model.rules.join(", ")}` : "", model.operators.length > 0 ? `the operators ${model.operators.join(", ")}` : ""].filter(Boolean).join(" and ");

export const opens = (title: string, section: string): boolean => title.startsWith(section) && !/^[A-Za-z0-9]/.test(title.slice(section.length));

/** The lines of the section a heading opens with these words: down to the next heading of its level or above. Null when no heading does. */
export function sectionLines(specLines: string[], section: string): number[] | null {
  const start = specLines.findIndex((text) => opens(HEADING.exec(text)?.[2] ?? "", section));

  if (start < 0) return null;
  const level = HEADING.exec(specLines[start] ?? "")?.[1]?.length ?? 1;
  const length = specLines.slice(start + 1).findIndex((text) => (HEADING.exec(text)?.[1]?.length ?? 7) <= level);
  const end = length < 0 ? specLines.length : start + 1 + length;

  return Array.from({ length: end - start }, (_, index) => start + 1 + index);
}

export interface SpecTag {
  line: number;
  name: string;
  path: string;
  /** the claims as written, `+` for each space */
  claims: string[];
  sections: string[];
}

export const specTagOf = (source: MaudeSource): SpecTag | undefined =>
  source.lines.flatMap((line) => {
    const [, name, path, claimed] = SPEC_TAG.exec(commentOf(line)) ?? [];
    const claims = claimed?.split(",") ?? [];

    return name && path ? [{ line: line.number, name, path, claims, sections: claims.map((claim) => claim.replaceAll("+", " ")) }] : [];
  })[0];

interface OutdatedHash {
  line: number;
  hash: string;
}

/** Per hash that only versions up to 0.4.3 gave a line of this spec, the first such line and its present hash. */
function outdatedHashes(specLines: string[]): Map<string, OutdatedHash> {
  const present = specLines.map(anchorHash);
  const current = new Set(present);
  const renewed = specLines.flatMap((text, index) => {
    const outdated = outdatedAnchorHash(text);
    const hash = present[index];

    return outdated && hash && !current.has(outdated) ? [[outdated, { line: index + 1, hash }] as const] : [];
  });

  return new Map(renewed.reverse());
}

export interface LinkOptions {
  /** a git ref: where a tag's hash is on no present line, the spec as it read there says what became of it */
  since?: string;
}

const nothingLinked = (found: LinkProblem): LinkReport => ({ links: [], skipped: [], leftOut: [], problems: [found] });

/** Links every tagged statement of one spec model to the line of its spec that says it, and reports what does not line up. */
export function linkSpec(modelFile: string, { since }: LinkOptions = {}): LinkReport {
  const source = parseMaude(modelFile, readFileSync(modelFile, "utf8"));
  const specTag = specTagOf(source);

  if (!specTag) {
    return nothingLinked(problem(modelFile, 1, "spec-tag", "name the spec this model states: *** @spec <name> <path to the spec>"));
  }
  const specFile = relative(process.cwd(), resolve(dirname(modelFile), specTag.path));

  if (!existsSync(specFile)) {
    return nothingLinked(problem(modelFile, 1, "spec-missing", `the spec ${specFile} does not exist`));
  }
  const specLines = proseOf(readFileSync(specFile, "utf8").split("\n"));
  const linesByHash = new Map<string, number[]>();

  specLines.forEach((text, index) => {
    const hash = anchorHash(text);

    if (hash) {
      linesByHash.set(hash, [...(linesByHash.get(hash) ?? []), index + 1]);
    }
  });

  const outdated = outdatedHashes(specLines);
  const tags = tagsOf(source);
  const links: Link[] = [];
  const problems: LinkProblem[] = specTag.sections
    .filter((section) => sectionLines(specLines, section) === null)
    .map((section) => problem(modelFile, 1, "section-missing", `no heading of ${specFile} starts with ${section}`));
  const claimed = specTag.sections.length === 0 ? null : new Set(specTag.sections.flatMap((section) => sectionLines(specLines, section) ?? []));

  const citedHashes = new Set(tags.flatMap(({ anchor }) => anchor ?? []));
  const history = since === undefined ? null : specHistory(specFile, since);
  const oldLines = proseOf(history?.oldLines ?? []);
  const rewordedLines = new Set<number>();
  const removal = (tag: Tag, cited: string, fixableEnding: string): LinkProblem => {
    const standing = coveredBy(tag, source);
    const named = source.text.includes(`"${specTag.name}:${tag.id}"`);

    if (statementsUnder(tag, source).length === 0 && !named) {
      return { ...problem(modelFile, tag.line, "statement-removed", `${cited}${fixableEnding}`), fixable: true };
    }

    return problem(modelFile, tag.line, "statement-removed", `${cited}; ${standing.rules.length + standing.operators.length > 0 ? `${standingUnder(standing)} still stand under it` : "what the model states under it still stands"}`);
  };
  const outdatedHash = (line: number, citing: string, hash: string, { line: specLine }: OutdatedHash, about?: string): LinkProblem => {
    specLines.forEach((text, index) => outdatedAnchorHash(text) === hash && rewordedLines.add(index + 1));

    return problem(modelFile, line, "outdated-hash", `${citing} cites line ${specLine} of ${specFile} by @${hash}, a hash spec-proof 0.4.3 took over its closing links as well: run links --fix`, about);
  };
  const unmatchedTag = (tag: Tag, anchor: string): LinkProblem => {
    const renewed = outdated.get(anchor);

    if (renewed) return outdatedHash(tag.line, `@stmt ${tag.id}`, anchor, renewed, `${specTag.name}:${tag.id}`);
    const edit = history === null ? null : editOf({ hash: anchor, oldLines, newLines: specLines, hunks: history.hunks, citedHashes });
    const was = (oldLine: number, oldWords: string): string => `@stmt ${tag.id}: line ${oldLine} of ${specFile} read "${oldWords}" at ${since}`;

    if (edit?.kind === "reworded") {
      rewordedLines.add(edit.newLine);

      return problem(modelFile, tag.line, "statement-reworded", `${was(edit.oldLine, edit.oldWords)} and line ${edit.newLine} now reads "${statementWords(specLines[edit.newLine - 1] ?? "")}"; read the model under the tag again against them`);
    }
    if (edit?.kind === "removed") return removal(tag, `${was(edit.oldLine, edit.oldWords)} and is gone`, "; nothing stands under the tag");

    const reworded = rewordedLine(tag.words, specLines, citedHashes);

    if (reworded !== null) {
      return problem(modelFile, tag.line, "statement-reworded", `@stmt ${tag.id} cites words that no line of ${specFile} carries; line ${reworded} reads "${statementWords(specLines[reworded - 1] ?? "")}" and the model under the tag must be read again against them`);
    }

    return removal(tag, `no line of ${specFile} carries @${anchor}, which @stmt ${tag.id} cites`, ", and no unlinked statement reads like it");
  };

  for (const tag of tags) {
    const lines = tag.anchor && HASH_ANCHOR.test(tag.anchor) ? (linesByHash.get(tag.anchor) ?? []) : [];
    const [line] = lines;

    if (tags.filter(({ id }) => id === tag.id).length > 1) {
      problems.push(problem(modelFile, tag.line, "duplicate-tag", `the statement ${tag.id} is tagged more than once`));
    } else if (tag.anchor === null) {
      problems.push(problem(modelFile, tag.line, "unlinked-tag", `@stmt ${tag.id} names no line of ${specFile}: write @L<line> and run links --fix`));
    } else if (LINE_ANCHOR.test(tag.anchor)) {
      problems.push(problem(modelFile, tag.line, "unstamped-tag", `@stmt ${tag.id} still cites a line number: run links --fix`));
    } else if (line === undefined) {
      problems.push(unmatchedTag(tag, tag.anchor));
    } else if (lines.length > 1) {
      problems.push(problem(modelFile, tag.line, "ambiguous-link", `lines ${lines.join(", ")} of ${specFile} all carry @${tag.anchor}`));
    } else {
      if (tag.modelHash !== null && tag.modelHash !== modelHashOf(tag, source)) {
        problems.push(problem(modelFile, tag.line, "model-changed", `the model under @stmt ${tag.id} (${specTag.name}:${tag.id}) changed since its stamp =${tag.modelHash}: read it again against the statement, then run links --agree`));
      }
      links.push({
        statement: `${specTag.name}:${tag.id}`,
        words: statementWords(specLines[line - 1] ?? ""),
        spec: { file: specFile, line, hash: tag.anchor },
        model: { file: modelFile, line: tag.line, ...coveredBy(tag, source) },
      });
    }
  }

  const tagged = new Set(tags.map(({ id }) => id));
  const named = new RegExp(`"${specTag.name}:([^"]+)"`, "g");

  for (const line of source.lines) {
    for (const [, id = ""] of line.code.matchAll(named)) {
      if (!tagged.has(id)) {
        problems.push(problem(modelFile, line.number, "untagged-name", `${specTag.name}:${id} is used but no @stmt ${id} tag says which line of the spec it states`, `${specTag.name}:${id}`));
      }
    }
  }

  for (const link of links.filter(({ model }) => model.kinds.length === 0)) {
    problems.push(problem(modelFile, link.model.line, "empty-tag", `nothing in the model states ${link.statement}: put the tag directly above what does`));
  }

  const skips = source.lines.flatMap((line) => {
    const [, hash, reason = ""] = SKIP_TAG.exec(commentOf(line)) ?? [];

    return hash ? [{ line: line.number, hash, reason }] : [];
  });
  const skipped = new Set(skips.map(({ hash }) => hash));
  const leftOut = skips.flatMap(({ line, hash, reason }): LeftOutStatement[] => {
    const [specLine] = linesByHash.get(hash) ?? [];

    return specLine === undefined ? [] : [{ file: modelFile, line, spec: { file: specFile, line: specLine }, words: statementWords(specLines[specLine - 1] ?? ""), reason }];
  });

  for (const { line, hash } of skips) {
    if (!HASH_ANCHOR.test(hash) || linesByHash.has(hash)) continue;
    const renewed = outdated.get(hash);

    if (renewed) {
      problems.push(outdatedHash(line, "this @skip", hash, renewed));
      continue;
    }
    const edit = history === null ? null : editOf({ hash, oldLines, newLines: specLines, hunks: history.hunks, citedHashes });
    const now = edit?.kind === "reworded" ? `: line ${edit.newLine} now reads "${statementWords(specLines[edit.newLine - 1] ?? "")}", and whether to leave it out is decided again` : "";

    const stale = problem(modelFile, line, "skip-stale", `no line of ${specFile} carries @${hash}, which this @skip leaves out${now}`);

    problems.push(edit?.kind === "reworded" ? stale : { ...stale, fixable: true });
  }
  const linked = new Set(links.map(({ spec }) => spec.line));

  specLines.forEach((text, index) => {
    const hash = anchorHash(text);

    if (isListItem(text) && hash && (claimed?.has(index + 1) ?? true) && !linked.has(index + 1) && !rewordedLines.has(index + 1) && !skipped.has(hash)) {
      problems.push(problem(specFile, index + 1, "unmodelled-statement", `no @stmt tag of ${modelFile} cites this statement (@${hash}); model it, or *** @skip @${hash} <why>`, hash));
    }
  });

  const statements = specLines.flatMap((text, index) => (isListItem(text) && anchorHash(text) ? [index + 1] : []));

  return {
    links,
    skipped: [...skipped],
    leftOut,
    specFile,
    rewordedLines: [...rewordedLines],
    withoutModelStamp: tags.filter((tag) => links.some(({ model }) => model.line === tag.line) && tag.modelHash === null).length,
    claimed: statements.filter((line) => claimed?.has(line) ?? true),
    unclaimed: [{ file: specFile, statements: statements.filter((line) => !(claimed?.has(line) ?? true)).length }],
    problems,
  };
}

const keyOf = ({ file, line, rule }: LinkProblem): string => `${file}:${line}:${rule}`;

/** The statements a model states by an example alone. An example is computed by the model itself, so it shows what the model does and cannot be broken by another spec. */
export const statedByExampleOnly = (links: Link[]): string[] =>
  links.filter(({ model }) => model.kinds.length === 1 && model.kinds[0] === "example").map(({ statement }) => statement);

/** Links the models given, where several files may each state a part of one spec: a statement is stated or skipped by exactly one of them. */
export function linkSpecs(modelFiles: string[], options: LinkOptions = {}): LinkReport {
  const reports = modelFiles.map((file) => linkSpec(file, options));
  const links = reports.flatMap((each) => each.links);
  const partsOf = (specFile: string): LinkReport[] => reports.filter((each) => each.specFile === specFile);
  const stated = new Map<string, Link[]>();

  for (const link of links) {
    stated.set(link.statement, [...(stated.get(link.statement) ?? []), link]);
  }
  const twice = [...stated.values()].flatMap(([first, ...others]) =>
    first === undefined
      ? []
      : others.map(({ statement, model }) =>
          problem(model.file, model.line, "duplicate-tag", `the statement ${statement} is tagged in ${first.model.file} as well`),
        ),
  );
  const taggedByOutdatedHash = new Set(reports.flatMap(({ problems }) => problems.filter(({ rule }) => rule === "outdated-hash").flatMap(({ about }) => about ?? [])));
  const elsewhere = (each: LinkProblem, report: LinkReport): boolean => {
    if (each.rule === "untagged-name") return stated.has(each.about ?? "") || taggedByOutdatedHash.has(each.about ?? "");
    if (each.rule !== "unmodelled-statement") return false;

    return partsOf(report.specFile ?? "").some(
      (part) => part.skipped.includes(each.about ?? "") || part.links.some(({ spec }) => spec.line === each.line) || (part.rewordedLines ?? []).includes(each.line),
    );
  };
  const kept = reports.flatMap((report) => report.problems.filter((each) => !elsewhere(each, report)));
  const once = [...new Map(kept.map((each) => [keyOf(each), each] as const)).values()];

  const specFiles = [...new Set(reports.flatMap((each) => each.specFile ?? []))];
  const unclaimed = specFiles.flatMap((file) => {
    const parts = partsOf(file);
    const answered = new Set(parts.flatMap((part) => part.claimed ?? []));
    const all = (parts[0]?.claimed?.length ?? 0) + (parts[0]?.unclaimed?.[0]?.statements ?? 0);

    return all === answered.size ? [] : [{ file, statements: all - answered.size }];
  });

  const withoutModelStamp = reports.reduce((sum, each) => sum + (each.withoutModelStamp ?? 0), 0);

  return { links, skipped: [...new Set(reports.flatMap((each) => each.skipped))], leftOut: reports.flatMap((each) => each.leftOut), unclaimed, withoutModelStamp, problems: [...once, ...twice] };
}

/** The model with every @L<line> anchor, and every hash of a version up to 0.4.3, replaced by the hash of that line of its spec. */
export function stampedModel(modelFile: string): string {
  const text = readFileSync(modelFile, "utf8");
  const specPath = text.split("\n").flatMap((line) => SPEC_TAG.exec(line.trim())?.[2] ?? [])[0];
  const specLines = specPath && existsSync(resolve(dirname(modelFile), specPath)) ? proseOf(readFileSync(resolve(dirname(modelFile), specPath), "utf8").split("\n")) : [];

  const outdated = outdatedHashes(specLines);

  return text.replace(/^(\s*\*\*\* @(?:stmt \S+|skip) @)(?:L(\d+)\b|([0-9a-f]{8})(?!\S))/gm, (whole, head: string, line: string | undefined, cited: string | undefined) => {
    const hash = cited ? outdated.get(cited)?.hash : anchorHash(specLines[Number(line) - 1] ?? "");

    return hash ? `${head}${hash}` : whole;
  });
}
