---
title: Rules
description: A rule says what can happen. It carries a label, and often calls an effect.
sidebar:
  order: 2
---

A **rule** says that a state of one shape can become a state of another shape.

```maude
  rl [member-borrows] : { member(MEMBER) book(Shelf.onShelf) SOUP } =>
    { lend(MEMBER, member(MEMBER) book(Shelf.onShelf) SOUP) } .
```

Read: where there is a member and the book is on the shelf, that member may borrow it. Nothing says the member *must*. The check follows every rule that can fire, in every order.

## Labels

Every rule has a **label** in lower case joined by hyphens: `[member-borrows]`. The report names a path by its labels, and a story tells a step with the phrase `act('member-borrows)`.

## Conditions

A rule with a condition is `crl ... if ... .`:

```maude
  crl [member-reserves] : { member(MEMBER) book(lentTo(OTHER)) SOUP } =>
    { reserved(MEMBER) member(MEMBER) book(lentTo(OTHER)) SOUP }
    if MEMBER =/= OTHER /\ not anyReserved(SOUP) .
```

## Effects: the door for a later spec

What a rule does can be written into the rule, or into an operator the rule calls. Use an operator, with an `[owise]` equation, wherever a later spec may change the outcome:

```maude
  op lend : Member Soup -> Soup .
  eq lend(MEMBER, book(Shelf.onShelf) SOUP) = book(lentTo(MEMBER)) SOUP [owise] .
```

A later spec then adds a more specific equation for `lend` and the older file is **never edited**. See [amendments](/spec-proof/concepts/amendments/).

## Dead rules

The check reports every rule of the model in its `rules` section:

```report
rules
  DEAD      door-locks (fires in no state the model reaches)
  ok        door-opens
```

A dead rule means the model is wrong or the starting soup is too small. Either way, **nothing that depends on that rule was checked**. `DEAD` is left to settle.

## What is not a rule

| The statement says | It becomes |
|---|---|
| something can happen | a rule |
| something is always true, or never happens | a [statement](/spec-proof/concepts/statements/) with `holds` |
| something happens in the end | a [promise](/spec-proof/concepts/promises/) |
| what a screen shows, what a service answers | a [saying](/spec-proof/concepts/sayings-and-agreement/) |
| an example, "when X then Y" | a scenario |
