import { testModel } from "@re-cinq/spec-proof/vitest";

let weeks: string[] = [];
let noted: string[] = [];

const start = (week: string[]): void => {
  weeks = week;
  noted = [];
};

/** The planted bug: a note is written for the current week too, a value no step of the model gives the rule. */
const writeNote = (week: string): void => {
  noted = noted.includes(week) ? noted : [...noted, week];
};

testModel({ checkFile: "src/vitest/fixtures/weeks.maude", module: "WEEKS-CHECK" }, { start, "note-written": writeNote }, () => ({ week: weeks, noted }));
