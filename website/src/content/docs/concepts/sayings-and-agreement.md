---
title: Sayings and agreement
description: What a screen shows and what a service answers, and how two statements disagree.
sidebar:
  order: 6
---

A statement about a screen or a service is a **saying**: in this state, this statement gives this subject this value of this property.

```maude
shows("lending:L5", "on-loan", "label", "On loan")
answers("lending:L6", "POST /loans", "status", "409")
```

| | statement | subject | property | value |
|---|---|---|---|---|
| `shows` | `lending:L5` | the screen part `on-loan` | `label` | `On loan` |
| `answers` | `lending:L6` | the request `POST /loans` | `status` | `409` |

A screen is **structure only**: which part shows what, and where it sits. A service is one request and one answer in one state. Nothing here knows a framework or a protocol library.

## Saying it per state

Each spec gives one operator from a soup to its sayings, joined by `;;`:

```maude
  op lendingSaid : Soup -> Sayings .
  eq lendingSaid(book(lentTo(MEMBER)) SOUP) =
    shows("lending:L5", "on-loan", "slot", "book.action") ;; shows("lending:L5", "on-loan", "label", "On loan") ;;
    answers("lending:L6", "POST /loans", "status", "409") .
  eq lendingSaid(SOUP) =
    shows("lending:L5", "borrow", "slot", "book.action") ;; shows("lending:L5", "borrow", "label", "Borrow") ;;
    answers("lending:L6", "POST /loans", "status", "201") [owise] .
```

The check module joins the sayings of every loaded spec:

```maude
  eq said(SOUP) = lendingSaid(SOUP) ;; reservationsSaid(SOUP) .
```

## Four ways to disagree

In *every* reachable state the check **compares all sayings with each other**.

| Conflict | When | Example |
|---|---|---|
| `two values` | one subject, one property, two values | `POST /loans` answers 201 and 409 |
| `taken twice` | two subjects hold one value of an exclusive property | two parts in the slot `book.action` |
| `leads nowhere` | a referring property names a subject no spec defines | a link to a tab that does not exist |
| `cannot happen` | an `action` names a rule that cannot fire in the state where it is offered | a Borrow button on the page of a book that is already lent |

Which properties are special:

| Property | Kind | Set in |
|---|---|---|
| `slot` | exclusive: one part per slot | `SCREEN` |
| `link` | refers to a page some spec must define | `SCREEN` |
| `redirect` | refers to a request some spec must define | `SERVICE` |
| `within` | names the part this part sits in, and says that part is there as well | `SCREEN` |
| `action` | names the label of the rule that using the part or making the request sets off | `REACH` |

A part is either there or not. Every `shows` also says that its part is there, and `hides("settings:S4", "save")` says that it is not. When one statement hides a part and another shows anything of it in the same state, the check reports `two values for presence of screen save`.

## A part within a part

`shows("editor:E2", "save", "within", "toolbar")` puts the save button in the toolbar. It says that the toolbar is there too, so a statement that hides the toolbar in the same state disagrees with it: `two values for presence of screen toolbar`. A part put in two different parts is reported as `two values for within`.

## What a part or a request does

A saying can name the rule that a button or a request sets off:

```maude
shows("lending:L5", "borrow", "action", "member-borrows")
answers("lending:L6", "POST /loans", "action", "member-borrows")
```

In every reachable state where this is said, the rule **must be able to fire**. If the page offers Borrow in a state where nobody can borrow, the check reports `cannot happen for action member-borrows of screen borrow`. Say the action only in the states where the spec offers it, next to the label or the status that goes with it. The check asks whether the rule can fire for *anyone* in that state, not for one member in particular.

## One caller, another answer

`answers` gives what a request answers to everyone. `answersTo` gives what it answers to one kind of caller:

```maude
answers("orders:O3", "GET /orders", "status", "200")
answersTo("guests:G2", "guest", "GET /orders", "status", "403")
```

The answer for everyone takes in the answer for each caller, so these two disagree: `two values for status of request GET /orders as guest`. Two callers with two answers do *not* disagree. When callers really get different answers, say each of them with `answersTo` and leave `answers` out.

## Your own properties

A model adds its own with `eq exclusive("address") = true .` or `eq refers("opens") = true .`, and says what exists with `eq defined("tab billing") = true .`, where `"tab billing"` is the value a link gives: `shows("tabs:T6", "plan-link", "link", "tab billing")`.

## Verdicts

| Verdict | Meaning |
|---|---|
| `CONFLICT` | two statements disagree and neither is declared to rewrite the other |
| `AMENDS` | they disagree, and one is declared to rewrite the other with `amendedBy` |

## Several things of one kind

A slot holds **one part in the whole world**. When each job has its own page with a toolbar, name the part and the slot per thing:

```maude
shows("jobs:J4", "toolbar of " + called(JOB), "slot", "actions of " + called(JOB))
```

or two jobs will conflict with each other.

## The general form

`shows` and `answers` are shorthands for `says(statement, subject, property, value)`. A message on a queue, a line in a file or a row of a report can be said the same way.
