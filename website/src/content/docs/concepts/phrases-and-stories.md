---
title: Phrases and stories
description: The words a model is told in, and how a finding becomes a story.
sidebar:
  order: 7
---

A finding is only useful when the person who wrote the spec can read it. So every fact, rule and statement of a model carries a **phrase**, and a finding is told in those phrases.

## The four kinds of phrase

| Phrase | For | Example |
|---|---|---|
| `say(fact)` | a fact that starts to hold | `eq say(book(Shelf.onShelf)) = "The book is on the shelf." .` |
| `unsay(fact, soup)` | a fact that stops holding, when that is worth saying | `eq unsay(reserved(MEMBER), SOUP) = called(MEMBER) + " no longer has a reservation." .` |
| `act('label)` | what happens when a rule fires | `eq act('member-borrows) = "A member borrows the book." .` |
| `claim("<spec>:<id>")` | the rule a statement states | `eq claim("lending:L4") = "the book is on the shelf or with a member, nowhere else." .` |

`say(fact) = ""` is for a fact not worth saying, such as bookkeeping nobody needs to read. A number becomes text with `string(COUNT, 10)`.

Phrases sit at the bottom of the module that declares what they describe.

## How a story is built

The story teller asks [Maude](https://maude.cs.illinois.edu/) for the **shortest path** from the starting soup to a state that breaks the statement. Then:

```
Given:
     Anna is a member.                      say() of each fact of the start
     Ben is a member.
     The book is on the shelf.
1. A member borrows the book.               act() of the rule that fired
     Anna has the book.                     say() of each fact the step added
...
4. The member gives the reservation up.
     Ben no longer has a reservation.       unsay() of each fact the step removed
Broken: reservations:R6, a held book is ... claim() of the statement
```

A statement that never breaks is told in one line:

```
Kept: gate:G3 holds in every state the model reaches.
```

## A missing phrase is said, never skipped

When a phrase is missing the story prints `[no phrase for ...]` in its place, and the linter reports it before that: `fact-phrase`, `rule-phrase`, `statement-phrase`. Two phrases with the same words are reported as well (`duplicate-phrase`), because **a reader could not tell the two steps apart**.

## Writing good phrases

- Write `act` phrases from the *outside*: "A member borrows the book." The facts under it say who.
- Write `say` phrases as full sentences that are true *after* the step: "Anna has the book."
- Write `claim` in lower case with a full stop. It is read after `Broken: <name>, `.
- Use **the spec's own words**. The reader should recognise each line.
