import { dirname } from "node:path";
import { equationsOf, statementsOf } from "./declarations.js";
import { finding, where, type Finding, type MaudeSource } from "./parse-maude.js";
import { PLAIN_STRING } from "./subject-rules.js";
import { isVocabularyFile } from "./vocabulary-rules.js";

const WORDING = /^(called|described|say)\((.+)\)$/;

interface Wording {
  at: { file: string; line: number };
  folder: string;
  function: string;
  term: string;
  words: string;
}

function wordingsOf(sources: MaudeSource[]): Wording[] {
  return equationsOf(statementsOf(sources.filter(({ file }) => !isVocabularyFile(file)))).flatMap(({ statement, left, right, conditional }) => {
    const [, wording, term] = WORDING.exec(left) ?? [];
    const words = PLAIN_STRING.exec(right)?.[1];

    return wording === undefined || term === undefined || !words || conditional
      ? []
      : [{ at: statement, folder: dirname(statement.file), function: wording, term, words }];
  });
}

export function sameWordsApartFindings(sources: MaudeSource[]): Finding[] {
  const wordings = wordingsOf(sources);

  return wordings.flatMap((wording) => {
    const other = wordings.find(
      ({ folder, function: wordingFunction, words }) => wordingFunction === wording.function && words === wording.words && folder !== wording.folder,
    );

    return other === undefined
      ? []
      : [
          finding(
            wording.at,
            "same-words-apart",
            `"${wording.words}" is also how ${where(other.at)} words ${other.term}: one thing has one word, so declare it once in the shared vocabulary`,
          ),
        ];
  });
}
