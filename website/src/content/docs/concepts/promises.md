---
title: Promises
description: Statements about what happens in the end, checked on every path.
sidebar:
  order: 5
---

Some statements are about *paths*, not states: *a held book is collected in the end*. No single state breaks that. A path breaks it, one on which the book is held and never collected.

Such a statement is a **promise**, a temporal formula:

```maude
  eq promise("reservations:R9") = [] (there(book(heldFor(Member.ben))) -> <> ~ there(book(heldFor(Member.ben)))) .
```

Always, if the book is held for Ben, then at some later point it is not.

## The pieces

| Written | Read as |
|---|---|
| `there(fact)` | exactly that fact is in the state |
| `kept("<spec>:<id>")` | that statement holds in the state |
| `[] x` | always x |
| `<> x` | at some later point x |
| `x -> y` | if x then y |
| `x U y` | x until y |
| `x /\ y`, `x \/ y`, `~ x` | and, or, not |

Common shapes:

| The spec says | The formula |
|---|---|
| in the end X, for good | `<> [] x` |
| whenever X, later Y | `[] (x -> <> y)` |

A model that makes promises includes the kernel module `PROMISE`.

## Your own propositions

`there` needs the *exact* fact. When a fact carries something that varies, declare a proposition and say when it holds:

```maude
  op settled : Job -> Prop [ctor] .
  eq { SOUP } |= settled(JOB) = isSettled(JOB, SOUP) .
```

## The end of a path

A state where nothing more can happen counts as **lasting forever**. So `<> [] settled(job)` holds for a job that ends and stays ended. In a report such an end shows as `deadlock`:

```report
  HOLE      reservations:R9 (from library)
      member-borrows > member-reserves > member-returns > member-cancels > member-asks-for-held-book > deadlock
      reaches: member(Member.anna) member(Member.ben) book(heldFor(Member.ben)) refused(Member.anna)
```

## No fairness

The checker assumes **nothing about what is likely**. If *any* rule can repeat forever, there is a path where the promised thing never happens, and the promise is a `HOLE`.

Before writing a promise, look for **rules that can fire without end**: select a tab, file again, requeue.

- **The spec bounds them** ("once", "at most twice"): model the bound with a bookkeeping fact.
- **The spec does not bound them**, and only such a loop breaks the promise: the finding is real as far as the spec's words go. Leave it for a person to decide.

## Verdicts

| Verdict | Meaning |
|---|---|
| `ok` | the formula holds on every path from the start |
| `HOLE` | a path breaks it; the report gives the rules along that path and the state it ends or loops in |
| `FAILS` | [Maude](https://maude.cs.illinois.edu/) could not check the formula; the report gives what it answered |

[Promise what happens in the end](/spec-proof/tutorials/promise-what-happens-in-the-end/) walks through one that breaks.
