const LOAD = /^load\s+(?:"([^"]*)"|((?:\\.|\S)+))\s*(?:(?:\*\*\*|---).*)?$/;

/** The file a load line names, whatever comment follows it. Maude takes a path with spaces in quotes, or with each space escaped. */
export function loadedFile(statement: string): string | undefined {
  const [, quoted, bare] = LOAD.exec(statement.trim()) ?? [];

  return quoted ?? bare?.replace(/\\(.)/g, "$1");
}

export const loadLine = (file: string): string => (/\s/.test(file) ? `load "${file}"` : `load ${file}`);
