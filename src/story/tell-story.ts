import { enforce } from "../enforce.js";
import { runMaude } from "../maude/run-maude.js";

export interface StoryRequest {
  checkFile: string;
  module: string;
  start: string;
  statement: string;
}

const unquoted = (line: string): string => line.replace(/^"|"$/g, "").replaceAll('\\"', '"');

/** The shortest way the model breaks one statement, in the specs' own phrases, one line per entry. */
export function tellStory({ checkFile, module, start, statement }: StoryRequest): string[] {
  const [known, answer] = runMaude(checkFile, [
    `red in ${module} : holds("${statement}", start("${start}")) .`,
    `red in ${module} : story('${module}, start("${start}"), "${statement}") .`,
  ]).answers;
  const told = answer?.match(/^result (?:Lines|String): ([\s\S]*)$/m)?.[1];

  enforce(/^result Bool: (true|false)$/m.test(known ?? ""), `${module} has no statement ${statement} that answers from start("${start}")`);
  enforce(told, `Maude told no story for ${statement} in ${module}:\n${answer ?? "no answer"}`);

  return told.split("\n").map(unquoted);
}
