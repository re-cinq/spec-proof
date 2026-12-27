import { existsSync, readFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { rulesOf, operatorsOf } from "../lint/declarations.js";
import { parseMaude, type MaudeSource, type SourceLine } from "../lint/parse-maude.js";
import { anchorHash, isListItem, statementWords } from "./anchor-hash.js";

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
  /** the statement an untagged-name problem is about, or the hash of the line an unmodelled-statement problem is about */
  about?: string;
}

export interface LinkReport {
  links: Link[];
  /** the hashes of the statements the model leaves out on purpose */
  skipped: string[];
  /** the spec the model states, when it names one that exists */
  specFile?: string;
  /** the statements of that spec this model answers for: its list items, or those of the sections it claims */
  claimed?: number[];
  /** per spec, how many statements sit in sections no model given claims */
  unclaimed?: Array<{ file: string; statements: number }>;
  problems: LinkProblem[];
}

interface Tag {
  line: number;
  id: string;
  anchor: string | null;
  words: string;
}

const SPEC_TAG = /^\*\*\* @spec (\S+) ([^\s#]+)(?:#(\S+))?$/;
const HEADING = /^(#{1,6})\s+(.*)$/;
const STMT_TAG = /^\*\*\* @stmt (\S+)(?: @(\S+))?(?: (.*))?$/;
const SKIP_TAG = /^\*\*\* @skip @(\S+) (.+)$/;
const LINE_ANCHOR = /^L(\d+)$/;
const HASH_ANCHOR = /^[0-9a-f]{8}$/;

const commentOf = (line: SourceLine): string => (line.code.trim() === "" ? (line.comment ?? "") : "");

const tagsOf = (source: MaudeSource): Tag[] =>
  source.lines.flatMap((line) => {
    const [, id, anchor, words] = STMT_TAG.exec(commentOf(line)) ?? [];

    return id ? [{ line: line.number, id, anchor: anchor ?? null, words: words ?? "" }] : [];
  });

/** What a tag covers: the statements under it, and under the tags that follow it directly, up to the next blank line. */
function coveredBy(tag: Tag, source: MaudeSource): Pick<Link["model"], "kinds" | "rules" | "operators"> {
  const after = source.lines.slice(tag.line);
  const firstCode = after.findIndex((line) => line.code.trim() !== "" || line.raw.trim() === "");
  const blank = after.findIndex((line, index) => index >= firstCode && line.raw.trim() === "");
  const last = blank < 0 ? source.lines.length : tag.line + blank;
  const covered = source.statements.filter((statement) => statement.line > tag.line && statement.line <= last);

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

const opens = (title: string, section: string): boolean => title.startsWith(section) && !/^[A-Za-z0-9]/.test(title.slice(section.length));

/** The lines of the section a heading opens with these words: down to the next heading of its level or above. Null when no heading does. */
function sectionLines(specLines: string[], section: string): number[] | null {
  const start = specLines.findIndex((text) => opens(HEADING.exec(text)?.[2] ?? "", section));

  if (start < 0) return null;
  const level = HEADING.exec(specLines[start] ?? "")?.[1]?.length ?? 1;
  const length = specLines.slice(start + 1).findIndex((text) => (HEADING.exec(text)?.[1]?.length ?? 7) <= level);
  const end = length < 0 ? specLines.length : start + 1 + length;

  return Array.from({ length: end - start }, (_, index) => start + 1 + index);
}

/** Links every tagged statement of one spec model to the line of its spec that says it, and reports what does not line up. */
export function linkSpec(modelFile: string): LinkReport {
  const source = parseMaude(modelFile, readFileSync(modelFile, "utf8"));
  const specTag = source.lines.flatMap((line) => {
    const [, name, path, sections] = SPEC_TAG.exec(commentOf(line)) ?? [];

    return name && path ? [{ name, path, sections: sections?.split(",").map((section) => section.replaceAll("+", " ")) ?? [] }] : [];
  })[0];

  if (!specTag) {
    return { links: [], skipped: [], problems: [problem(modelFile, 1, "spec-tag", "name the spec this model states: *** @spec <name> <path to the spec>")] };
  }
  const specFile = relative(process.cwd(), resolve(dirname(modelFile), specTag.path));

  if (!existsSync(specFile)) {
    return { links: [], skipped: [], problems: [problem(modelFile, 1, "spec-missing", `the spec ${specFile} does not exist`)] };
  }
  const specLines = readFileSync(specFile, "utf8").split("\n");
  const linesByHash = new Map<string, number[]>();

  specLines.forEach((text, index) => {
    const hash = anchorHash(text);

    if (hash) {
      linesByHash.set(hash, [...(linesByHash.get(hash) ?? []), index + 1]);
    }
  });

  const tags = tagsOf(source);
  const links: Link[] = [];
  const problems: LinkProblem[] = specTag.sections
    .filter((section) => sectionLines(specLines, section) === null)
    .map((section) => problem(modelFile, 1, "section-missing", `no heading of ${specFile} starts with ${section}`));
  const claimed = specTag.sections.length === 0 ? null : new Set(specTag.sections.flatMap((section) => sectionLines(specLines, section) ?? []));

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
      problems.push(problem(modelFile, tag.line, "stale-link", `no line of ${specFile} carries @${tag.anchor}, which @stmt ${tag.id} cites`));
    } else if (lines.length > 1) {
      problems.push(problem(modelFile, tag.line, "ambiguous-link", `lines ${lines.join(", ")} of ${specFile} all carry @${tag.anchor}`));
    } else {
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

  const skipped = new Set(source.lines.flatMap((line) => SKIP_TAG.exec(commentOf(line))?.[1] ?? []));
  const linked = new Set(links.map(({ spec }) => spec.line));

  specLines.forEach((text, index) => {
    const hash = anchorHash(text);

    if (isListItem(text) && hash && (claimed?.has(index + 1) ?? true) && !linked.has(index + 1) && !skipped.has(hash)) {
      problems.push(problem(specFile, index + 1, "unmodelled-statement", `no @stmt tag of ${modelFile} cites this statement (@${hash}); model it, or *** @skip @${hash} <why>`, hash));
    }
  });

  const statements = specLines.flatMap((text, index) => (isListItem(text) && anchorHash(text) ? [index + 1] : []));

  return {
    links,
    skipped: [...skipped],
    specFile,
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
export function linkSpecs(modelFiles: string[]): LinkReport {
  const reports = modelFiles.map(linkSpec);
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
  const elsewhere = (each: LinkProblem, report: LinkReport): boolean => {
    if (each.rule === "untagged-name") return stated.has(each.about ?? "");
    if (each.rule !== "unmodelled-statement") return false;

    return partsOf(report.specFile ?? "").some(
      (part) => part.skipped.includes(each.about ?? "") || part.links.some(({ spec }) => spec.line === each.line),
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

  return { links, skipped: [...new Set(reports.flatMap((each) => each.skipped))], unclaimed, problems: [...once, ...twice] };
}

/** The model with every @L<line> anchor replaced by the hash of that line of its spec. */
export function stampedModel(modelFile: string): string {
  const text = readFileSync(modelFile, "utf8");
  const specPath = text.split("\n").flatMap((line) => SPEC_TAG.exec(line.trim())?.[2] ?? [])[0];
  const specLines = specPath && existsSync(resolve(dirname(modelFile), specPath)) ? readFileSync(resolve(dirname(modelFile), specPath), "utf8").split("\n") : [];

  return text.replace(/^(\s*\*\*\* @(?:stmt \S+|skip) @)L(\d+)\b/gm, (whole, head: string, line: string) => {
    const hash = anchorHash(specLines[Number(line) - 1] ?? "");

    return hash ? `${head}${hash}` : whole;
  });
}
