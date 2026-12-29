---
title: Parts and file kinds
description: How a model that outgrows one file is cut, first by the sections of the spec and then by kind.
sidebar:
  order: 9
---

A small model is one file, `spec.maude`, beside its `check.maude`. No file may hold more than 200 lines, so a longer model is cut in two steps: first into parts, then, when a part is still too long, by kind.

## First cut: one part per section of the spec

Cut where the spec cuts. Each section, or a few small ones, becomes a part named after it, and `spec.maude` only includes the parts.

```
specs/pausing/
  spec.md
  spec.maude        the module PAUSING: includes the parts
  holding.maude     PAUSING-HOLDING, for the section on what a pause holds back
  resuming.maude    PAUSING-RESUMING, for the section on resuming
  check.maude
```

A later spec can then build on one part without loading the rest.

## Second cut: one kind of statement per file

A part holds five kinds of thing. The logic is what the others are about, so it keeps the part's plain name. The other four can each move into a file named after the part and the kind.

| File | Holds | Read about it |
|---|---|---|
| `holding.maude` | the logic: sorts, constructors, helper operators and their equations | [Soup and facts](/spec-proof/concepts/soup-and-facts/) |
| `holding.rules.maude` | only the labelled rules, `rl` and `crl` | [Rules](/spec-proof/concepts/rules/) |
| `holding.statements.maude` | only what the spec claims: `holds`, `scenario`, `promise` | [Statements](/spec-proof/concepts/statements/), [Promises](/spec-proof/concepts/promises/) |
| `holding.words.maude` | only the phrases: `say`, `called`, `described`, `act`, `claim` | [Phrases and stories](/spec-proof/concepts/phrases-and-stories/) |
| `holding.worlds.maude` | only the starting worlds, `start` | [The check file](/spec-proof/concepts/the-check-file/) |

The kinds are these four and no others. They are optional: move out only the kind that makes the part too long, one at a time. Phrases are usually the first to go, since they are many and nothing else reads them.

```
specs/pausing/
  spec.md
  spec.maude
  holding.maude
  holding.words.maude
  resuming.maude
  check.maude
```

## What a kind file looks like

Its module is the part's module name plus the kind, and it includes the part, because the phrases speak of the part's facts:

```maude
*** The words of what a pause holds back.
mod PAUSING-HOLDING-WORDS is
  including PAUSING-HOLDING .

  vars LOOP : Loop .

  eq say(held(LOOP)) = called(LOOP) + " is paused." .
  eq act('loop-pauses) = "The loop is paused." .
endm
```

A kind file may also hold what any file needs: comments, the modules it includes, variables, and a helper operator with its equations when only this file uses it. It declares no sort and no constructor: those are logic.

`check.maude` loads the part, then its kind files, and `spec.maude` includes the modules of both.

## Why the logic has no kind in its name

In a folder listing the files of one part sort together, the logic first:

```
holding.maude
holding.rules.maude
holding.words.maude
resuming.maude
```

You open `holding.maude` to learn what the part is, and a kind file only when you need that kind. A name such as `holding-words.maude` would read as a part called "holding words", so the linter keeps the dot for kinds and reports any other second extension.

## What the linter holds you to

| Rule | Reports |
|---|---|
| [`file-kind`](/spec-proof/reference/lint-rules/#file-kinds) | a second extension that is not one of the four kinds |
| [`kind-content`](/spec-proof/reference/lint-rules/#file-kinds) | a statement in a file of another kind, a sort or a constructor in a kind file, and a kind file that holds none of its kind |
| [`kind-partner`](/spec-proof/reference/lint-rules/#file-kinds) | a kind file with no part beside it, one that does not include its part or is not named after it, and a statement left in the part once its kind has a file |
| `file-length` | a file longer than 200 lines |

## Loading every model at once

When a folder holds many models, `spec-proof index <folder>` writes an `all.maude` there that loads the `check.maude` of each, a model after the models it builds on. One Maude session then holds them all:

```sh
spec-proof index specs
maude specs/all.maude
```

The file is generated. `lint` reports `stale-index` when it no longer matches the folder, and `spec-proof lint --fix` writes it again. See [Conventions](/spec-proof/reference/conventions/) for every rule of naming and layout in one place.
