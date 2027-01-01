import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { linkSpec, linkSpecs } from "./link-spec.js";

const OPENING = "- The door opens when someone pushes it.";
const NEVER_LOCKED = "- An open door is never locked.";
const SPEC = ["# Door", "", OPENING, NEVER_LOCKED, ""];

const OPENS = ["  *** @stmt D1 @70eabaa0 the door opens", "  rl [door-opens] : { door(false) } => { door(true) } .", ""];
const LOCKED_EMPTY = ["  *** @stmt D2 @d55f648e an open door is never locked", ""];
const LOCKED_STANDING = ["  *** @stmt D2 @d55f648e an open door is never locked", '  eq holds("door:D2", SOUP) = true .', ""];

const modelText = (...body: string[]): string => ["*** A door.", "*** @spec door spec.md", "mod DOOR is", ...body, "endm", ""].join("\n");

interface Repository {
  folder: string;
  model: string;
  specPath: string;
  edit: (spec: string[]) => void;
}

const git = (folder: string, ...args: string[]): string => execFileSync("git", ["-C", folder, "-c", "commit.gpgsign=false", ...args], { encoding: "utf8" });

function repositoryWith(spec: string[], ...body: string[]): Repository {
  const folder = mkdtempSync(join(tmpdir(), "spec-proof-since-"));

  git(folder, "init", "-q");
  git(folder, "config", "user.name", "Tester");
  git(folder, "config", "user.email", "tester@example.com");
  writeFileSync(join(folder, "spec.md"), spec.join("\n"));
  writeFileSync(join(folder, "spec.maude"), modelText(...body));
  git(folder, "add", ".");
  git(folder, "commit", "-q", "-m", "spec");

  return { folder, model: join(folder, "spec.maude"), specPath: relative(process.cwd(), join(folder, "spec.md")), edit: (lines) => writeFileSync(join(folder, "spec.md"), lines.join("\n")) };
}

const problemsSince = (repository: Repository, since = "HEAD") => linkSpec(repository.model, { since }).problems;
const rulesSince = (repository: Repository, since = "HEAD"): string[] => problemsSince(repository, since).map(({ rule }) => rule);

describe("links since a commit: a statement reworded", () => {
  it("is statement-reworded naming line 4 as it read and as it reads when one line changed", () => {
    const repository = repositoryWith(SPEC, ...OPENS, ...LOCKED_EMPTY);

    repository.edit(["# Door", "", OPENING, "- A door that stands open can never be locked.", ""]);

    expect(problemsSince(repository)).toEqual([
      {
        file: repository.model,
        line: 7,
        rule: "statement-reworded",
        message: `@stmt D2: line 4 of ${repository.specPath} read "An open door is never locked." at HEAD and line 4 now reads "A door that stands open can never be locked."; read the model under the tag again against them`,
      },
    ]);
  });

  it("is statement-reworded from line 4 for the hash eeb2602e, which 0.4.3 took over a closing link that has changed since", () => {
    const repository = repositoryWith(["# Door", "", OPENING, "- An open door is never locked ([validated by locks](door.test.ts#L9)).", ""], ...OPENS, "  *** @stmt D2 @eeb2602e an open door is never locked", "");

    repository.edit(["# Door", "", OPENING, "- An open door is never locked ([validated by locks](door.test.ts#L12)).", ""]);

    expect(problemsSince(repository).map(({ rule, message }) => [rule, message.replace(/^.*? line 4 of \S+ /, "")])).toEqual([
      ["statement-reworded", 'read "An open door is never locked." at HEAD and line 4 now reads "An open door is never locked."; read the model under the tag again against them'],
    ]);
  });

  it("maps two adjacent reworded lines by position, line 3 to D1 and line 4 to D2", () => {
    const repository = repositoryWith(SPEC, ...OPENS, ...LOCKED_EMPTY);

    repository.edit(["# Door", "", "- Pushing the door makes it swing wide.", "- Nobody may lock a door that stands open.", ""]);

    expect(problemsSince(repository).map(({ rule, message }) => [rule, message.replace(/^.*? at HEAD and /, "")])).toEqual([
      ["statement-reworded", 'line 3 now reads "Pushing the door makes it swing wide."; read the model under the tag again against them'],
      ["statement-reworded", 'line 4 now reads "Nobody may lock a door that stands open."; read the model under the tag again against them'],
    ]);
  });

  it("picks the reworded line 5 for D2 and leaves the inserted line 4 unmodelled when both replace line 4 in one hunk", () => {
    const repository = repositoryWith(SPEC, ...OPENS, ...LOCKED_EMPTY);

    repository.edit(["# Door", "", OPENING, "- A door can be painted in any colour.", "- An open door is never locked, whoever asks.", ""]);

    expect(problemsSince(repository).map(({ rule, line, message }) => [rule, line, message.replace(/^.*? at HEAD and /, "").slice(0, 7)])).toEqual([
      ["statement-reworded", 7, "line 5 "],
      ["unmodelled-statement", 4, "no @stm"],
    ]);
  });

  it("is statement-removed for both tags when two old lines become one new line sharing under half their words", () => {
    const repository = repositoryWith(SPEC, ...OPENS, ...LOCKED_EMPTY);

    repository.edit(["# Door", "", "- Nothing else happens at all.", ""]);

    expect(rulesSince(repository)).toEqual(["statement-removed", "statement-removed", "unmodelled-statement"]);
  });

  it("reports no unmodelled-statement for line 4 once D2 is reported reworded onto it", () => {
    const repository = repositoryWith(SPEC, ...OPENS, ...LOCKED_EMPTY);

    repository.edit(["# Door", "", OPENING, "- A door that stands open can never be locked.", ""]);

    expect(rulesSince(repository)).toEqual(["statement-reworded"]);
  });

  it("reports no unmodelled-statement for the reworded line in the model that does not carry the tag", () => {
    const repository = repositoryWith(SPEC, ...OPENS, ...LOCKED_EMPTY);
    const opening = join(repository.folder, "opening.maude");
    const locking = join(repository.folder, "locking.maude");

    writeFileSync(opening, modelText(...OPENS));
    writeFileSync(locking, modelText(...LOCKED_EMPTY));
    git(repository.folder, "add", ".");
    git(repository.folder, "commit", "-q", "-m", "split");
    repository.edit(["# Door", "", OPENING, "- A door that stands open can never be locked.", ""]);

    expect(linkSpecs([opening, locking], { since: "HEAD" }).problems.map(({ rule }) => rule)).toEqual(["statement-reworded"]);
  });

  it("still links a statement moved without change from line 3 to line 4", () => {
    const repository = repositoryWith(SPEC, ...OPENS, ...LOCKED_STANDING);

    repository.edit(["# Door", "", NEVER_LOCKED, OPENING, ""]);

    expect(linkSpec(repository.model, { since: "HEAD" })).toMatchObject({ problems: [], links: [{ statement: "door:D1", spec: { line: 4 } }, { statement: "door:D2", spec: { line: 3 } }] });
  });

  it("counts a fenced list item of the old file for nothing, so one old statement and one new one are reworded by position", () => {
    const fenced = ["# Door", "", OPENING, NEVER_LOCKED, "```", "- A fenced item that is no statement.", "```", ""];
    const repository = repositoryWith(fenced, ...OPENS, ...LOCKED_EMPTY);

    repository.edit(["# Door", "", OPENING, "- Nobody can lock a door that stands open.", ""]);

    expect(rulesSince(repository)).toEqual(["statement-reworded"]);
  });
});

describe("links since a commit: a statement removed", () => {
  it("is statement-removed and fixable for a deleted line 4 with nothing under its tag", () => {
    const repository = repositoryWith(SPEC, ...OPENS, ...LOCKED_EMPTY);

    repository.edit(["# Door", "", OPENING, ""]);

    expect(problemsSince(repository)).toEqual([
      {
        file: repository.model,
        line: 7,
        rule: "statement-removed",
        message: `@stmt D2: line 4 of ${repository.specPath} read "An open door is never locked." at HEAD and is gone; nothing stands under the tag`,
        fixable: true,
      },
    ]);
  });

  it("is statement-removed and not fixable for a deleted line 4 with an invariant under its tag", () => {
    const repository = repositoryWith(SPEC, ...OPENS, ...LOCKED_STANDING);

    repository.edit(["# Door", "", OPENING, ""]);

    expect(problemsSince(repository)).toEqual([
      {
        file: repository.model,
        line: 7,
        rule: "statement-removed",
        message: `@stmt D2: line 4 of ${repository.specPath} read "An open door is never locked." at HEAD and is gone; what the model states under it still stands`,
      },
    ]);
  });
});

describe("links since a commit: falling back to the word-overlap guess", () => {
  const REWORDED_TAG = ["  *** @stmt D2 @d55f648e an open door is never locked or shut", ""];
  const GUESS = /cites words that no line of \S+spec\.md carries; line 4 reads "An open door is never locked\."/;

  it("keeps the guess when no commit is given", () => {
    const repository = repositoryWith(SPEC, ...OPENS, ...REWORDED_TAG);

    repository.edit(["# Door", "", OPENING, "- An open door is never locked, ever.", ""]);

    expect(linkSpec(repository.model).problems.map(({ message }) => message).join()).toMatch(/cites words that no line of \S+spec\.md carries; line 4 reads "An open door is never locked, ever\."/);
  });

  it("keeps the guess for a spec outside any git repository", () => {
    const folder = mkdtempSync(join(tmpdir(), "spec-proof-nogit-"));

    writeFileSync(join(folder, "spec.md"), ["# Door", "", OPENING, "- An open door is never locked.", ""].join("\n"));
    writeFileSync(join(folder, "spec.maude"), modelText(...OPENS, "  *** @stmt D2 @00000000 an open door is never locked or shut", ""));

    expect(linkSpec(join(folder, "spec.maude"), { since: "HEAD" }).problems.map(({ message }) => message).join()).toMatch(GUESS);
  });

  it("keeps the guess for a spec that did not exist at the commit", () => {
    const repository = repositoryWith(SPEC, ...OPENS, "  *** @stmt D2 @00000000 an open door is never locked or shut", "");

    git(repository.folder, "rm", "-q", "--cached", "spec.md");
    git(repository.folder, "commit", "-q", "-m", "no spec");
    git(repository.folder, "add", "spec.md");
    git(repository.folder, "commit", "-q", "-m", "spec again");

    expect(problemsSince(repository, "HEAD~1").map(({ message }) => message).join()).toMatch(GUESS);
  });

  it("keeps the guess for a hash that no line of the old file carries either", () => {
    const repository = repositoryWith(SPEC, ...OPENS, "  *** @stmt D2 @00000000 an open door is never locked or shut", "");

    expect(problemsSince(repository).map(({ message }) => message).join()).toMatch(GUESS);
  });

  it("is an error reading no such commit: nope for a commit the repository does not know", () => {
    const repository = repositoryWith(SPEC, ...OPENS, ...LOCKED_EMPTY);

    expect(() => linkSpec(repository.model, { since: "nope" })).toThrow(new Error("no such commit: nope"));
  });
});
