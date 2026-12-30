---
title: Lint rules
description: Every rule of spec-proof lint, by name.
sidebar:
  order: 5
---

`spec-proof lint` prints one line per finding: `<file>:<line>  <rule>  <message>`. Rules that look across files (duplicates, phrases) need **all the files in one run**. The conventions the rules enforce are told in one place on [conventions](/spec-proof/reference/conventions/).

## Format

| Rule | Asks for |
|---|---|
| `no-tab` | spaces, never a tab |
| `no-trailing-space` | no spaces at the end of a line |
| `line-length` | lines of at most 120 characters |
| `comment-space` | a space after `***` |
| `no-block-comment` | no `*** (`, which opens a comment that runs over many lines |
| `comment-marker` | comments written with `***`, not `---` |
| `file-comment` | a first line `*** ...` saying what the file holds |
| `final-newline` | exactly one newline at the end of the file |
| `indent` | 0 spaces for `mod`, `fmod`, `endm`, `endfm` and `load`; 2 for a statement in a module; 4 or more for a line that continues one |

## Names

| Rule | Asks for |
|---|---|
| `module-name` | capitals joined by hyphens: `LIBRARY-CHECK` |
| `rule-label` | every rule labelled, in lower case joined by hyphens: `member-borrows` |
| `operator-name` | camelCase, three letters or more: `heldFor`, never `j1` or `on` |
| `operator-arguments` | at most five arguments; more cannot be read by position |
| `variable-name` | a whole word in capitals, three letters or more: `MEMBER`, never `M` |
| `unused-variable` | no variable declared and never used |
| `constant-name` | a constructor constant named `<Sort>.<value>`, with a lower-case camelCase value: `Outcome.success`, never `success` |

### `constant-name`

A constructor constant, an operator with no arguments and `ctor` among its attributes, is named after its sort: the prefix is the exact name of the sort it has, then a dot, then the value in camelCase starting in lower case. The rule reports a constant named otherwise, and any other operator whose name is a word with a dot in it (`Pause.held : Repo -> Pause`), because only a constant carries its sort in its name. A mixfix name such as `_.size` is left alone.

Two kinds of constant are exempt: an identity element, a name given in an `id:` attribute of any operator of the linted files (`none`, `noLine`), and a constant of the kernel's sort `Fact`, which keeps a plain camelCase name (`doorLocked`) because every element of a soup is a fact. A value that carries data is not a constant and keeps a plain name: `pause(Repo.app, Loop.triage)`.

```maude
ops success failure : -> Outcome [ctor] .
```

```
outcomes.maude:2  constant-name  success: a constant of sort Outcome is named Outcome.success
outcomes.maude:2  constant-name  failure: a constant of sort Outcome is named Outcome.failure
```

```maude
ops Outcome.success Outcome.failure : -> Outcome [ctor] .
```

Maude reads `Outcome.success` as one name, and so does every other rule: a word of the shared vocabulary, a duplicate or an unused variable is judged by the whole name.

## Duplicates

| Rule | Reports |
|---|---|
| `duplicate-operator` | an operator declared twice in one module with the same arguments |
| `duplicate-label` | two rules with one label |
| `duplicate-statement` | the same equation or rule written twice |
| `duplicate-left-side` | two unconditional equations, neither `[owise]`, that rewrite the same term; only one can win |
| `duplicate-phrase` | two phrases with the same words; a reader cannot tell them apart |
| `duplicate-tag` | one statement tagged twice in one file |

## Stories

| Rule | Reports |
|---|---|
| `fact-phrase` | a constructor of sort `Fact` with no `say(...)` |
| `rule-phrase` | a rule with no `act('label)` |
| `statement-phrase` | a `holds` statement with no `claim("...")` |
| `holds-everywhere` | a `holds` statement with no equation for a plain soup, so it answers only in some states |

## Requests

The check compares requests **as they are written**. One request spelled two ways is two requests to it, and their answers are never compared.

| Rule | Reports |
|---|---|
| `route-trailing-slash` | a request in `answers(...)` that ends with a slash: `POST /loans/` |
| `route-spelling` | a request that another `answers(...)` writes differently: `GET /loans/42` beside `GET /loans/{id}`, or `GET /loans/{loan}` beside `GET /loans/{id}` |

Both rules read *only* requests written as one string. A request joined from pieces, such as `"GET /jobs/" + called(JOB)`, is left alone.

## Shared vocabulary

A project may keep Maude modules in a folder named `vocabulary` that only name things, and a register of subjects, `subjects.json`, in that folder. The rules below need the vocabulary files among the files of the run.

| Rule | Reports |
|---|---|
| `vocabulary-states` | a file in a `vocabulary` folder that states something: an equation for `holds`, `scenario`, `promise`, `claim`, `amendedBy`, `says`, `shows`, `hides`, `answers` or `answersTo`, a `rl` or `crl`, or a `@spec`, `@stmt` or `@skip` tag. Operators, sorts, subsorts, variables and helper equations are fine; specs state things |
| `private-word` | an operator or a sort declared outside the vocabulary under a name the vocabulary declares, whatever an operator's arguments (sort names are shared by every module a check loads): use the vocabulary's word, or name a different thing differently. It replaces `shared-operator-name` on the same line |
| `unregistered-subject` | a saying whose subject (the request of `answers`, `answersTo`; the part of `shows`, `hides`; the subject of `says`) matches the pattern of a kind in `subjects.json` and is not among its names. A request with a query string is judged by the part before `?`. When one registered name differs only by the names in `{...}` or `:name` parameters or a trailing slash, the message says how the register spells it. A subject that matches no kind is free text and is not judged |
| `unregistered-name` | a constant of a kind's sort (an operator with no arguments whose range is that sort) whose spoken name, the plain string of its `eq called(<constant>) = "<name>" .`, is not among the kind's names; or one with no such equation, which cannot be checked. Constants are read in every linted file, vocabulary included |
| `private-name` | a constant of a kind's sort declared outside the vocabulary: the kind is closed, so declare the constant once in the shared vocabulary and use it |
| `same-words-apart` | two equations `eq called(<term>) = "<string>" .` (also `described`, `say`) in different spec folders with the same function and the same plain string: one thing has one word, so declare it once in the shared vocabulary. An empty string, a string joined from pieces, a conditional equation, a vocabulary file and two equations in one folder are not judged. It needs no register |

An operator with arguments is never judged by `unregistered-name` or `private-name`.

`subjects.json` is found in a `vocabulary` folder that holds one of the linted files, or given with `--subjects <file>`:

```json
{
  "routes": { "pattern": "^(GET|POST|PUT|PATCH|DELETE) /", "names": ["GET /jobs", "GET /jobs/{id}"] },
  "tools": { "pattern": "^lore_", "names": ["lore_search_memory"] },
  "stations": { "sort": "Station", "names": ["enrol", "author"] }
}
```

A kind has a `pattern`, a `sort`, or both. A kind with a `sort` is closed: its names are the constants of that sort, and only the vocabulary declares them. A kind with only a `sort` takes no part in `unregistered-subject`.

A malformed file, a kind with neither `pattern` nor `sort`, a `sort` that is no string, or a pattern that is no regular expression stops the run with one error.

## File kinds

A model folder holds parts. A part is `<part>.maude`; the statements of one kind can move out of it into `<part>.<kind>.maude`. The kinds are exactly these four, and they are optional: a part may keep everything in `<part>.maude`.

| File | Holds |
|---|---|
| `<part>.maude` | the logic of the part: sorts, constructors, helper operators and their equations, and anything a kind file of the part does not hold. No kind in its name |
| `<part>.rules.maude` | only the labelled rules, `rl` and `crl` |
| `<part>.statements.maude` | only what the spec says of the logic: `holds(...)`, `scenario(...)` and `promise(...)` equations |
| `<part>.words.maude` | only the phrases: `say`, `called`, `described`, `act` and `claim` equations |
| `<part>.worlds.maude` | only the starting worlds: `start(...)` equations |

`spec.maude` and `check.maude` are parts like any other: `spec.words.maude` holds the words of `spec.maude`. An equation is of a kind when its left side starts with that operator and an opening bracket, `say(` or `start(`. A kind file may also hold comments, `including`, `protecting` and `extending`, `var` and `vars`, and helper operators that are not constructors with their equations.

| Rule | Reports |
|---|---|
| `file-kind` | a file `<part>.<word>.maude` whose word is not one of the four kinds, and a name with more than one extension after the part |
| `kind-content` | in a kind file, one finding per statement that belongs elsewhere (a rule in a words file, a phrase in a rules file, a `sort`, `subsort` or `ctor` operator in any kind file), saying where it goes; and one at line 1 when the file holds none of what its kind is for |
| `kind-partner` | a kind file with no `<part>.maude` among the files or beside it on disk; a kind file whose module includes neither the part's module nor the module of another kind file of the part; a kind file whose module is not `<PART-MODULE>-<KIND>` in capitals; a statement of a kind still standing in `<part>.maude` once `<part>.<kind>.maude` is among the files |

The part's module is the first module `<part>.maude` declares. The module checks of `kind-partner` are made only when `<part>.maude` is among the linted files; a part that is not among them but exists beside the kind file raises no finding.

```
staged-questions.words.maude:5  kind-content  a rule in a words file: move it to staged-questions.rules.maude or staged-questions.maude
staged-questions.words.maude:2  kind-partner  STAGED-WORDS is the module of a words file: name it STAGED-QUESTIONS-WORDS, the module of its part and the kind
```

## Generated index

| Rule | Reports |
|---|---|
| `stale-index` | an `all.maude` that `spec-proof index` wrote and that differs from what it would write now, or the `exports.maude` beside it, when it is missing or differs |

Given files, `lint` looks in the folder above each file's own folder. An `all.maude` whose first line is `*** Generated by spec-proof index: loads every model under this folder. Do not edit.` is checked; any other `all.maude`, such as the kernel's or a vocabulary's, is hand-written and never read. `lint --fix` rewrites a stale generated index and creates none. See [`index`](/spec-proof/reference/cli/#index).

## Maude itself

| Rule | Reports |
|---|---|
| `maude` | with `--load <check.maude>`: every `Warning:` and `Advisory:` [Maude](https://maude.cs.illinois.edu/) prints while loading that file |

[Maude](https://maude.cs.illinois.edu/) does not stop for a warning. A misspelled operator or a variable of the wrong sort loads, and then **quietly matches nothing**. That is why the warnings are findings here.

## An example

A five-line file that breaks nine rules:

```maude
mod bad is
  op j1 : -> Fact [ctor] .
	vars S : Soup .
  rl { j1 S } => { S } . 
endm
```

```
bad.maude:3  no-tab  a tab; indent with spaces
bad.maude:4  no-trailing-space  spaces at the end of the line
bad.maude:1  file-comment  start the file with a *** line saying what it holds
bad.maude:3  indent  a statement here starts at 2 spaces, not 1
bad.maude:1  module-name  bad: name a module in capitals joined by hyphens
bad.maude:4  rule-label  give the rule a label: a story and a trace name it by that
bad.maude:2  operator-name  j1: name an operator in camelCase, three letters or more
bad.maude:3  variable-name  S: name a variable as a whole word in capitals, three letters or more
bad.maude:2  fact-phrase  the fact j1 has no say(...) phrase
9 to fix
```

Under the count, `lint` prints [how to fix this](/spec-proof/reference/cli/#how-to-fix-this): the task to give an agent with the convert-spec skill.

## Imported models

| Rule | Reports |
|---|---|
| `import-clash` | a `holds` or `promise` equation of the project whose statement name starts with the name of a spec an import also states under, such as `runs:R9` beside an imported `runs:R1`: a report could not tell whose statement it names, so rename the project's spec. Also reported, on `spec-proof.json`, for two imports that clash with each other: a finding in a file of one import that it does not have when judged without the other imports, such as a rule label both use. The message names the file, the line and the rule |

Lint reads every file under `<specs>/imports/` of a project with a `spec-proof.json`. An imported vocabulary counts as vocabulary for `private-word`, `private-name` and `unregistered-name`, and the imported registers of subjects are joined with the project's. No finding is located in an imported file. See [imported models](/spec-proof/concepts/imported-models/).
