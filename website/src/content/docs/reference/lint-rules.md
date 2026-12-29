---
title: Lint rules
description: Every rule of spec-proof lint, by name.
sidebar:
  order: 5
---

`spec-proof lint` prints one line per finding: `<file>:<line>  <rule>  <message>`. Rules that look across files (duplicates, phrases) need **all the files in one run**.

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
