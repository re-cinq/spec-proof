export interface SourceLine {
  number: number;
  raw: string;
  code: string;
  comment: string | null;
}

export interface Statement {
  file: string;
  line: number;
  module: string | null;
  keyword: string;
  text: string;
}

export interface MaudeSource {
  file: string;
  text: string;
  lines: SourceLine[];
  statements: Statement[];
}

export interface Finding {
  file: string;
  line: number;
  rule: string;
  message: string;
}

const MODULE_START = /^(?:fmod|mod)\s+(\S+)\s+is$/;
const MODULE_END = /^(?:endfm|endm)$/;

function commentStart(raw: string): number {
  let inString = false;

  for (let index = 0; index < raw.length; index += 1) {
    if (raw[index] === '"' && raw[index - 1] !== "\\") {
      inString = !inString;
    }
    if (!inString && raw.startsWith("***", index)) {
      return index;
    }
  }

  return -1;
}

function sourceLine(raw: string, index: number): SourceLine {
  const start = commentStart(raw);

  return {
    number: index + 1,
    raw,
    code: (start < 0 ? raw : raw.slice(0, start)).trimEnd(),
    comment: start < 0 ? null : raw.slice(start),
  };
}

const closes = (code: string): boolean =>
  code.endsWith(" .") || MODULE_START.test(code.trim()) || MODULE_END.test(code.trim()) || code.trim().startsWith("load ");

function statementsOf(file: string, lines: SourceLine[]): Statement[] {
  const statements: Statement[] = [];
  let module: string | null = null;
  let open: { line: number; parts: string[] } | null = null;

  for (const line of lines.filter(({ code }) => code.trim() !== "")) {
    open ??= { line: line.number, parts: [] };
    open.parts.push(line.code.trim());
    if (!closes(line.code)) {
      continue;
    }
    const text = open.parts.join(" ");

    module = MODULE_START.exec(text)?.[1] ?? module;
    statements.push({ file, line: open.line, module, keyword: text.split(/\s+/)[0] ?? "", text });
    module = MODULE_END.test(text) ? null : module;
    open = null;
  }

  return statements;
}

export function parseMaude(file: string, text: string): MaudeSource {
  const lines = text.split("\n").map(sourceLine);

  return { file, text, lines, statements: statementsOf(file, lines) };
}

export const withoutStrings = (text: string): string => text.replace(/"(?:[^"\\]|\\.)*"/g, '""');

export const finding = (at: { file: string; line: number }, rule: string, message: string): Finding => ({
  file: at.file,
  line: at.line,
  rule,
  message,
});

export const where = ({ file, line }: { file: string; line: number }): string => `${file}:${line}`;
