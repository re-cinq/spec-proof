---
title: The command
description: The commands of spec-proof, their arguments and their exit codes.
sidebar:
  order: 1
---

```
usage:
  spec-proof init [<package>...]
  spec-proof lint [--fix] [--load <check.maude>] [--subjects <subjects.json>] <file.maude>...
  spec-proof check [--json] <check.maude> <CHECK-MODULE>
  spec-proof links [--fix] [--agree] [--json] [--since <git-ref>] <spec.maude>...
  spec-proof story <check.maude> <CHECK-MODULE> <start> <statement>
  spec-proof steps [--json] <check.maude> <CHECK-MODULE>
  spec-proof test-file [--out <file>] <check.maude> <CHECK-MODULE>
  spec-proof mutants [--json] [--only <file.maude>] [--limit <n>] <check.maude> <CHECK-MODULE> -- <test command...>
  spec-proof replayed [--json] <model.maude>... -- <test command...>
  spec-proof vocabulary [--min <n>] <model.maude>...
  spec-proof index [--check] <folder>
  spec-proof workspace <folder>
  spec-proof prompt <spec>
  spec-proof kernel
  spec-proof version
```

`check`, `story`, `steps`, `test-file`, `mutants`, `replayed` and `lint --load` run [Maude](https://maude.cs.illinois.edu/). The binary is the one `MAUDE` points at, or `maude` on the path. `SPEC_PROOF_MAUDE_TIMEOUT_MS` stops a [Maude](https://maude.cs.illinois.edu/) run after that many milliseconds.

`kernel` prints the folder of the kernel the command was installed with, and `version` prints the version of the command. [Maude](https://maude.cs.illinois.edu/) is told about that folder on every run, so a check file anywhere can start with `load spec-proof.maude`.

## init

```sh
spec-proof init [<package>...]
```

Sets a project up and fetches the models it imports. Run it in the root of the repository. See [imported models](/spec-proof/concepts/imported-models/).

| Run | What it does |
|---|---|
| the first, with no package | finds the folder of the specs (the one that holds a `vocabulary` folder or model folders, `specs` when there is none), lists the dependencies of `package.json`, asks which ones the project imports models from, and writes `spec-proof.json` |
| a later one, with no package | asks nothing and fetches again what `spec-proof.json` declares |
| with packages | adds them to `spec-proof.json`, asks nothing, and fetches |

The other settings of [`spec-proof.json`](/spec-proof/reference/spec-proof-json/) stay as they are.

Where there is no terminal nobody is asked, and the first run declares no import.

A package is the name of an installed npm package, whose repository address and version give the git address and the tag `v<version>`, or an address with a ref, `<git address>#<tag or commit>`.

Fetching replaces `<specs>/imports/` with one copy of each imported repository, of the imports of the imports too, and writes `<specs>/imports/all.maude`, which loads them in order. It prints one line per copy, `<repository>  <ref>  <commit>`, and needs `git` on the path. No other command uses the network.

`check`, `lint`, `steps` and `testModel` exit 2 when a copy is missing or is of another version than the project asks for now, and say to run `spec-proof init`.

## check

```sh
spec-proof check [--json] <check.maude> <CHECK-MODULE>
```

Checks one spec's model against the specs it includes. A file the check file loads counts only as far as the check module includes its modules, directly or through another module. The check runs in **six passes**:

| Pass | What it judges |
|---|---|
| `scenarios` | each example of the spec against the model |
| `rules` | each rule: does it fire in some reachable state |
| `agreement` | what the specs say about shared subjects, in every reachable state |
| `holes` | each `holds` statement, in every reachable state |
| `amendments` | each amendment the checked spec declares: is it needed |
| `promises` | each promise, on every path from every start |

| Argument | Meaning |
|---|---|
| `<check.maude>` | the [check file](/spec-proof/concepts/the-check-file/) |
| `<CHECK-MODULE>` | the module in it, such as `LIBRARY-CHECK` |
| `--json` | print the report as [JSON](/spec-proof/reference/check-json/) |

Exits 0 with `nothing to settle`, 1 with `<n> to settle`. See [verdicts](/spec-proof/reference/verdicts/).

It **refuses to run** when the module does not say `eq checked = "<spec>" .`, or states no `start("<name>")`.

## steps

```sh
spec-proof steps [--json] <check.maude> <CHECK-MODULE>
```

Lists **every step the model allows**, and the names a test table may use for them. It is what [`testModel`](/spec-proof/reference/test-model/) replays against your code, shown before you write a test.

| Block | What it lists |
|---|---|
| `rules` | each rule that fires from a start, with the variables it gives a function |
| `operators` | each operator with equations that a pure function can stand for, with its argument sorts and its result sort |
| `facts` | each fact name that occurs in a state the model reaches |
| `steps` | each step once: the rule it ends with, and the shortest way to it from a start |
| `never reached` | printed only when there is something to list: each rule that never fires, and each variable of a rule with the declared constants no step gives it, as `note-written  WEEK is never current` |

| Argument | Meaning |
|---|---|
| `<check.maude>` | the [check file](/spec-proof/concepts/the-check-file/) |
| `<CHECK-MODULE>` | the module in it |
| `--json` | print the same as JSON, with the plain values of every state |

Exits 0.

## test-file

```sh
spec-proof test-file [--out <file>] <check.maude> <CHECK-MODULE>
```

Writes the **boilerplate test file** for a model: a [`testModel`](/spec-proof/reference/test-model/) call with an entry for every rule, a `start` entry, and a reader with a key for every fact. Each place you have to fill in holds `notWrittenYet()`, and a test that reaches one is reported as skipped. With `SPEC_PROOF_REQUIRED=1` it fails instead.

| Argument | Meaning |
|---|---|
| `<check.maude>` | the [check file](/spec-proof/concepts/the-check-file/) |
| `<CHECK-MODULE>` | the module in it |
| `--out <file>` | write the file there, with the path to the check file relative to it. Without it the file is printed |

It **refuses to overwrite** a file that exists, and exits 2. See the tutorial [test your code against the model](/spec-proof/tutorials/test-your-code-against-the-model/).

## mutants

```sh
spec-proof mutants [--json] [--only <file.maude>] [--limit <n>] <check.maude> <CHECK-MODULE> -- <test command...>
```

Changes the model one small place at a time and runs your tests on each change. See [mutants](/spec-proof/reference/mutants/).

## story

```sh
spec-proof story <check.maude> <CHECK-MODULE> <start> <statement>
```

Tells the **shortest way** from one start to a state that breaks one statement.

```sh
spec-proof story examples/library/check.maude LIBRARY-CHECK library reservations:R6
```

| Argument | Meaning |
|---|---|
| `<start>` | the name of a start, as in `start("library")`; quote it in the shell when it has spaces |
| `<statement>` | a statement with a `holds` equation, such as `reservations:R6` or `agreement` |

Prints the story, or `Kept: <statement> holds in every state the model reaches.` Exits 0 in both cases. It stops with an error for a name that has no `holds`, such as a rule's or a promise's statement.

## replayed

```sh
spec-proof replayed [--json] <model.maude>... -- <test command...>
```

Runs your tests once and lists the rules that **no test replays** and the facts that no test compares, when no test says why, and everything the tests leave out with the reason given. Exits 0 when every rule and fact is covered or explained, 1 when one is not, 2 when the command could not run. See [replayed](/spec-proof/reference/replayed/).

## links

```sh
spec-proof links [--fix] [--agree] [--json] [--since <git-ref>] <spec.maude>...
```

Links every statement of each spec to the part of its model that states it. This command does *not* run [Maude](https://maude.cs.illinois.edu/).

| Argument | Meaning |
|---|---|
| `<spec.maude>...` | one or more models, each with a `@spec` tag |
| `--fix` | first rewrite each file with what needs no judgement: `@L<line>` anchors become hashes, hashes written by versions up to 0.4.3 become the present ones, the tag of a removed statement under which the model states nothing is deleted, a `@skip` of a statement that is gone is deleted, and the claim of a renamed heading is rewritten. It *never* writes a model stamp |
| `--agree` | write or refresh the **model stamp** (`=<8 hex digits>`) of every tag, after a person has read the model against its statements |
| `--since <git-ref>` | read each spec as it was at that commit, so a broken link is told exactly as reworded or removed, with the old and the present words. Without it, or where git has no answer, the kind is guessed from the words in the tag. An unknown commit is an error |
| `--json` | print links and problems as JSON |

Prints one line per link: the statement, its place in the spec, its place in the model, and the rule labels and operators under the tag. Then one line per problem, and every statement a `@skip` leaves out, with its reason. Exits 0 with `<n> statements linked`, or `<n> statements linked, <m> left out`, 1 with `<n> to fix`, 2 when the command could not run. After `<n> to fix` it prints [how to fix this](#how-to-fix-this), except with `--json`. See [link tags](/spec-proof/reference/link-tags/) and [drift](/spec-proof/concepts/drift/).

Lines inside a fenced code block of a spec are neither headings nor statements.

## How to fix this

When `lint` or `links` reports something to fix, it ends with a block that says what to do next:

```report
3 to fix

How to fix this
  This command settles what needs no judgement (1 of 3):
    spec-proof links --fix specs/gate/spec.maude
  What is left (2 of 3) takes judgement, so no command fixes it. An agent fixes it with the convert-spec skill:
    1. Lay out what the skill reads, unless skills/, kernel/ and examples/library/ are in this folder already:
         spec-proof workspace .
    2. Give the agent this task:
         Read skills/convert-spec/SKILL.md, above all its section "Tags: the link to the spec". Then fix everything this command reports: ...
```

The block has up to two parts, and each one is printed only when it applies.

- **What a command settles.** These are the findings that need no judgement: for `links`, a tag that still cites a line number, the tag of a removed statement that models nothing and a `@skip` of a statement that is gone; for `lint`, a stale generated index. The part is left out when you already ran the command with `--fix`.
- **What an agent settles.** Every other finding asks somebody to read the model against the spec, and no command does that. The block prints the task for an agent, which names [the convert-spec skill](/spec-proof/reference/convert-spec-skill/), the section of it that covers these findings, and the command to run until nothing is left. Paste the task into any agent tool that can read files and run commands.

## workspace and prompt

```sh
spec-proof workspace <folder>
spec-proof prompt <spec>
```

The two commands a converter needs, whatever tool runs the agent.

`workspace` copies into the folder what the skill tells a converter to read by relative path: `kernel/`, `skills/convert-spec/SKILL.md` and `examples/library/`. It prints the three paths. The folder must exist; the specs go in its `specs/` folder.

`prompt` prints the instruction for converting `specs/<spec>/spec.md`, the same words as the prompt of `agents/convert-spec.md`. Give them to the agent as its task. See [the convert-spec skill](/spec-proof/reference/convert-spec-skill/).

## lint

```sh
spec-proof lint [--fix] [--load <check.maude>] [--subjects <subjects.json>] <file.maude>...
```

Checks that [Maude](https://maude.cs.illinois.edu/) files are formatted, readable and free of duplicates.

| Argument | Meaning |
|---|---|
| `<file.maude>...` | the files to read; give **all of them in one run**, because some rules look across files |
| `--fix` | first rewrite every stale generated `all.maude`, and the `exports.maude` beside it, above the model folders of the files (see [`index`](#index)); it creates none and touches no hand-written one |
| `--load <check.maude>` | also load that file in [Maude](https://maude.cs.illinois.edu/) and report every warning and advisory it prints |
| `--subjects <subjects.json>` | the register of subjects to judge sayings against; without it, the `subjects.json` of a `vocabulary` folder that holds a linted file is used |

In a project with a `spec-proof.json`, lint also reads the files under `<specs>/imports/` and the registers of subjects among them. It knows their words and reports nothing located in them.

Prints one line per finding, `<file>:<line>  <rule>  <message>`. Exits 0 with `<n> files, nothing to fix`, 1 with `<n> to fix`, followed by [how to fix this](#how-to-fix-this). See [lint rules](/spec-proof/reference/lint-rules/).

```sh
spec-proof lint --load examples/library/check.maude kernel/*.maude examples/library/check.maude examples/library/vocabulary/*.maude examples/library/*/spec.maude
```

## index

```sh
spec-proof index [--check] <folder>
```

Writes `<folder>/all.maude`, which loads every model under the folder: one `load <child>/check.maude` line per direct child folder that holds a `check.maude`, after two comment lines and `set show advisories off .` (each check file loads the kernel and its parts again, which Maude would otherwise announce). A child whose `check.maude` loads `../<other child>/...` comes after that child; the rest go by name, and a cycle is broken by name. It prints how many models the file loads, and refuses a folder in which no child holds a `check.maude`.

It also writes `<folder>/exports.maude`, the file through which another repository imports these models. It loads every file of the folder that a `check.maude` loads, each once and a model after those it loads. It leaves out the check files, the `<part>.worlds.maude` files, the kernel and everything under `imports/`, because an importer builds its own worlds and fetches its own imports.

With `--check` nothing is written. A missing `all.maude` or `exports.maude`, or one that is not what `index` would write, prints one `stale-index` finding and exits 1; current ones print nothing and exit 0.

`--check` also prints one `spec-without-model` finding, and exits 1, for each spec below the folder that no model states. This is on unless [`spec-proof.json`](/spec-proof/reference/spec-proof-json/#everyspecmodelled) turns it off or names the spec with a reason.

## vocabulary

```sh
spec-proof vocabulary [--min <n>] <model.maude>...
```

Helps a project start its shared vocabulary. Prints, as JSON, every operator name declared in `--min` or more different spec folders (the folder holding the file; default 3) among the files given, most-used first, each with where and how it is declared:

```json
[{ "name": "repoOf", "folders": 5, "declarations": [{ "file": "specs/a/model.maude", "line": 12, "arguments": ["Repo", "State"], "sort": "Fact" }] }]
```

Exits 0.

## Exit codes

| Code | Meaning |
|---|---|
| 0 | nothing to fix, nothing to settle, or a story told |
| 1 | something to fix or settle, a wrong call, or an error |
