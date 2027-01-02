---
title: Conventions
description: Every convention a model follows, in one place, with the rule that enforces each.
sidebar:
  order: 9
---

This page is the readable summary. [Lint rules](/spec-proof/reference/lint-rules/) is the reference for each rule, and every convention below links to the rule that enforces it.

## The folder of a model

A spec has a folder, `specs/<name>/`, and in it the spec, its model and its check:

```
specs/reservations/
  spec.md
  spec.maude
  check.maude
```

`spec.maude` holds one module named after the spec in capitals and carries no `load` lines. `check.maude` loads the kernel, the shared vocabulary, the specs this one builds on and then `spec.maude`, and holds the module `<NAME>-CHECK`. See [the check file](/spec-proof/concepts/the-check-file/).

A model that outgrows one file is cut by the sections of the spec, one part per section, such as `pausing.maude` with the module `<NAME>-PAUSING`; `spec.maude` then only includes the parts. No line is longer than 120 characters and no file longer than 200 lines (`line-length`, `file-length`). Every file starts with a `*** ` comment saying what it holds, indents a statement in a module by 2 spaces and a continuation by 4 or more, and ends with exactly one newline (`file-comment`, `indent`, `final-newline`).

## File kinds

A part may move statements of one kind out into a file of its own:

| File | Holds |
|---|---|
| `<part>.maude` | the logic: sorts, constructors, helper operators and their equations. No kind in its name |
| `<part>.rules.maude` | only the labelled rules |
| `<part>.statements.maude` | only `holds`, `scenario` and `promise` equations |
| `<part>.words.maude` | only `say`, `called`, `described`, `act` and `claim` equations |
| `<part>.worlds.maude` | only `start` equations |

The kinds are exactly these four, and optional. The module of a kind file is the part's module plus the kind, `PAUSING-WORDS`, and it includes the part:

```maude
*** The words of the pausing part.
mod PAUSING-WORDS is
  including PAUSING .

  eq act('loop-pauses) = "The loop is paused." .
endm
```

Enforced by [`file-kind`, `kind-content` and `kind-partner`](/spec-proof/reference/lint-rules/#file-kinds). [Parts and file kinds](/spec-proof/concepts/parts-and-file-kinds/) walks through cutting a model this way.

## Names

| What | Written | Example | Rule |
|---|---|---|---|
| module | capitals joined by hyphens | `LIBRARY-CHECK` | `module-name` |
| rule label | lower case joined by hyphens | `member-borrows` | `rule-label` |
| operator | camelCase, three letters or more | `heldFor` | `operator-name` |
| variable | a whole word in capitals, three letters or more | `MEMBER` | `variable-name` |
| constructor constant | `<Sort>.<value>`, the value in camelCase starting in lower case | `Outcome.success` | `constant-name` |

An operator has at most five arguments (`operator-arguments`), and a variable is declared only when used (`unused-variable`). Two constants are exempt from `<Sort>.<value>`: an identity element named in an `id:` attribute (`none`), and a constant of the kernel's sort `Fact`, which keeps a plain name (`doorLocked`). Only a constructor constant carries a dot in its name. See [`constant-name`](/spec-proof/reference/lint-rules/#constant-name).

## Shared words

Modules in a folder named `vocabulary` only name things: sorts, facts, helper operators. A spec states them (`vocabulary-states`), and does not declare a word again that the vocabulary has (`private-word`). The register `subjects.json` spells each request, tool or page once, and the rules `unregistered-subject`, `unregistered-name` and `private-name` judge sayings against it. See [the shared vocabulary](/spec-proof/concepts/shared-vocabulary/).

## The generated index

`spec-proof index <folder>` writes `<folder>/all.maude`, which loads the `check.maude` of every model under the folder, a model after the models it loads. Never edit it: `lint` reports it as `stale-index` when it is out of date, and `lint --fix` rewrites it. An `all.maude` that does not start with the generated line, the kernel's or a vocabulary's, is hand-written and left alone. `index --check` also reports a spec below the folder that no model states. See [`index`](/spec-proof/reference/cli/#index).

## Links to the spec

A model names its spec with `*** @spec <name> <path>`, tags each statement with `*** @stmt <id> @<anchor> <words>` directly above it, and leaves one out on purpose with `*** @skip @<anchor> <why>`. See [link tags](/spec-proof/reference/link-tags/); `spec-proof links` reports every problem.
