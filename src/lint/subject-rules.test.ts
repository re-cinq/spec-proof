import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { lintFiles } from "./lint.js";

const REGISTER = {
  routes: {
    pattern: "^(GET|POST|PUT|PATCH|DELETE) /",
    names: ["GET /jobs", "GET /jobs/{id}", "POST /jobs"],
  },
  tools: { pattern: "^lore_", names: ["lore_search_memory"] },
};

const inModule = (...body: string[]): string =>
  ["*** A model.", "fmod JOBS is", ...body.map((line) => `  ${line}`), "endfm", ""].join("\n");

interface Project {
  spec: string;
  register: string;
  folder: string;
}

function projectWith(specBody: string[], register: unknown = REGISTER): Project {
  const folder = mkdtempSync(join(tmpdir(), "subjects-"));
  mkdirSync(join(folder, "vocabulary"));
  mkdirSync(join(folder, "jobs"));
  const spec = join(folder, "jobs", "spec.maude");
  const registerFile = join(folder, "vocabulary", "subjects.json");

  writeFileSync(spec, inModule(...specBody));
  writeFileSync(registerFile, typeof register === "string" ? register : JSON.stringify(register));

  return { spec, register: registerFile, folder };
}

const unregistered = (files: string[], subjects?: string) =>
  lintFiles(files, undefined, subjects).filter(({ rule }) => rule === "unregistered-subject");

describe("unregistered-subject", () => {
  it("reports GET /job as missing from the register of routes, with the register's path", () => {
    const { spec, register, folder } = projectWith(['eq jobsSaid = answers("jobs:J1", "GET /job", "status", "200") .']);

    expect(unregistered([spec], register)).toEqual([
      {
        file: spec,
        line: 3,
        rule: "unregistered-subject",
        message: `GET /job is not in the register of routes (${register})`,
      },
    ]);
    expect(folder).toBeTruthy();
  });

  it("finds the register in the vocabulary folder of a linted vocabulary file", () => {
    const { spec, register, folder } = projectWith(['eq jobsSaid = answers("jobs:J1", "GET /job", "status", "200") .']);
    const words = join(folder, "vocabulary", "words.maude");

    writeFileSync(words, inModule("sort Job ."));

    expect(unregistered([spec, words])).toMatchObject([{ message: `GET /job is not in the register of routes (${register})` }]);
  });

  it("judges nothing when no register is found beside the linted files", () => {
    const { spec } = projectWith(['eq jobsSaid = answers("jobs:J1", "GET /job", "status", "200") .']);

    expect(unregistered([spec])).toEqual([]);
  });

  it("judges nothing in a registered route", () => {
    const { spec, register } = projectWith(['eq jobsSaid = answers("jobs:J1", "GET /jobs/{id}", "status", "200") .']);

    expect(unregistered([spec], register)).toEqual([]);
  });

  it("judges GET /jobs?state=dead by GET /jobs, which is registered", () => {
    const { spec, register } = projectWith(['eq jobsSaid = answers("jobs:J1", "GET /jobs?state=dead", "status", "200") .']);

    expect(unregistered([spec], register)).toEqual([]);
  });

  it("judges GET /task?state=dead by GET /task, which is not registered", () => {
    const { spec, register } = projectWith(['eq jobsSaid = answers("jobs:J1", "GET /task?state=dead", "status", "200") .']);

    expect(unregistered([spec], register)).toMatchObject([{ message: `GET /task is not in the register of routes (${register})` }]);
  });

  it("tells lore_search_memory graph_augment=true to say what follows lore_search_memory in the property", () => {
    const { spec, register } = projectWith(['eq jobsSaid = answers("jobs:J1", "lore_search_memory graph_augment=true", "returns", "graph") .']);

    expect(unregistered([spec], register)).toMatchObject([
      {
        message: `lore_search_memory graph_augment=true is not in the register of tools (${register}): the register has lore_search_memory; say what follows it in the property, so every spec names the subject alike`,
      },
    ]);
  });

  it.each([
    { written: "GET /jobs/:id", spelt: "GET /jobs/{id}" },
    { written: "GET /jobs/{job}", spelt: "GET /jobs/{id}" },
    { written: "GET /jobs/", spelt: "GET /jobs" },
  ])("adds that the register spells $written as $spelt", ({ written, spelt }) => {
    const { spec, register } = projectWith([`eq jobsSaid = answers("jobs:J1", "${written}", "status", "200") .`]);

    expect(unregistered([spec], register)).toMatchObject([
      {
        message: `${written} is not in the register of routes (${register}): the register spells it ${spelt}`,
      },
    ]);
  });

  it("adds no spelling when two registered routes differ from it only by their parameter names", () => {
    const register = {
      routes: {
        pattern: "^GET /",
        names: ["GET /jobs/{id}", "GET /jobs/{key}"],
      },
    };
    const { spec, register: file } = projectWith(['eq jobsSaid = answers("jobs:J1", "GET /jobs/:name", "status", "200") .'], register);

    expect(unregistered([spec], file)).toMatchObject([{ message: `GET /jobs/:name is not in the register of routes (${file})` }]);
  });

  it.each([
    {
      name: "answersTo",
      saying: 'answersTo("jobs:J1", "guest", "GET /job", "status", "403")',
    },
    {
      name: "says with a request subject and a caller",
      saying: 'says("jobs:J1", "request GET /job as guest", "status", "403")',
    },
    {
      name: "says with the bare route",
      saying: 'says("jobs:J1", "GET /job", "status", "403")',
    },
    { name: "shows", saying: 'shows("jobs:J1", "GET /job", "label", "Jobs")' },
    { name: "hides", saying: 'hides("jobs:J1", "GET /job")' },
  ])("reports GET /job said through $name", ({ saying }) => {
    const { spec, register } = projectWith([`eq jobsSaid = ${saying} .`]);

    expect(unregistered([spec], register)).toMatchObject([{ message: `GET /job is not in the register of routes (${register})` }]);
  });

  it("reports lore_search_memorys against the register of tools", () => {
    const { spec, register } = projectWith(['eq jobsSaid = shows("jobs:J1", "lore_search_memorys", "label", "Search") .']);

    expect(unregistered([spec], register)).toMatchObject([
      {
        message: `lore_search_memorys is not in the register of tools (${register})`,
      },
    ]);
  });

  it("does not judge a subject that matches no kind as free text", () => {
    const { spec, register } = projectWith(['eq jobsSaid = shows("jobs:J1", "resume button", "label", "Resume") .']);

    expect(unregistered([spec], register)).toEqual([]);
  });

  it("does not judge a request joined from pieces", () => {
    const { spec, register } = projectWith(['eq jobsSaid(JOB) = answers("jobs:J1", "GET /jobs/" + called(JOB), "status", "200") .']);

    expect(unregistered([spec], register)).toEqual([]);
  });

  it.each([
    {
      name: "JSON that does not parse",
      register: "{ routes: ",
      reason: /subjects\.json.*not JSON/,
    },
    {
      name: "a kind with no pattern",
      register: { routes: { names: [] } },
      reason: /routes.*pattern/,
    },
    {
      name: "a pattern that is no expression",
      register: { routes: { pattern: "(", names: [] } },
      reason: /pattern of routes is not a regular expression/,
    },
    {
      name: "names that are no list of strings",
      register: { routes: { pattern: "^GET", names: [1] } },
      reason: /routes.*names/,
    },
  ])("stops with one clear error for $name", ({ register, reason }) => {
    const { spec, register: file } = projectWith(['eq jobsSaid = answers("jobs:J1", "GET /job", "status", "200") .'], register);

    expect(() => lintFiles([spec], undefined, file)).toThrow(reason);
  });
});
