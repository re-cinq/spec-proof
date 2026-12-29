---
title: The check as JSON
description: The shape of what check --json prints.
sidebar:
  order: 3
---

```sh
spec-proof check --json examples/library/check.maude LIBRARY-CHECK
```

prints one object. The exit code is the *same* as without `--json`.

## The report

| Field | Type | Meaning |
|---|---|---|
| `checked` | string | the spec the check is of |
| `module` | string | the check module |
| `walked` | array of `{ start, states }` | per start, how many states were looked at |
| `judgements` | array | every **judgement**, in the order of the passes |
| `toSettle` | number | how many judgements are not `ok`, `amends` or `needed` |

## A judgement

| Field | Type | Present | Meaning |
|---|---|---|---|
| `pass` | string | always | `scenarios`, `rules`, `agreement`, `holes`, `amendments` or `promises` |
| `verdict` | string | always | in lower case: `ok`, `fails`, `conflict`, `amends`, `breaks`, `hole`, `needed`, `unneeded`, `dead` |
| `subject` | string | always | a statement, a rule label, a scenario name, or a conflict in words |
| `statements` | array of strings | always | the statements the judgement is about, by name; empty for a rule |
| `by` | string | when amended | the statement declared to rewrite the subject |
| `detail` | string | sometimes | why, in words |
| `start` | string | when a path was found, and for promises | the start the path leaves from |
| `path` | array of strings | when a path was found | the labels of the rules along it |
| `reaches` | string | when a path was found | the state reached, as a soup |
| `story` | array of strings | for a broken `holds` statement | the story, one line per entry |

## An example

```json
{
  "pass": "holes",
  "verdict": "amends",
  "subject": "lending:L4",
  "statements": ["lending:L4", "reservations:R3"],
  "by": "reservations:R3",
  "start": "library",
  "path": ["member-borrows", "member-reserves", "member-returns"],
  "reaches": "member(Member.anna) member(Member.ben) book(heldFor(Member.ben)) reserved(Member.ben)",
  "story": [
    "Given:",
    "     Anna is a member.",
    "     Ben is a member.",
    "     The book is on the shelf.",
    "1. A member borrows the book.",
    "     Anna has the book.",
    "2. Another member reserves the book.",
    "     Ben has a reservation.",
    "3. The member returns the book.",
    "     The book is held for Ben.",
    "Broken: lending:L4, the book is on the shelf or with a member, nowhere else."
  ]
}
```

## From a statement to a line of the spec

`statements` holds names such as `lending:L4`. `spec-proof links --json` gives, for each name, the file and line of the spec and the hash of its words. Joining the two turns a finding into **a place in a document**. See [link tags](/spec-proof/reference/link-tags/).
