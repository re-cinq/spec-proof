---
title: Statements
description: A statement that must hold in every state, its name, and the examples a spec gives.
sidebar:
  order: 3
---

A **statement** is one list item of a spec. In a model it has a name, `"<spec>:<id>"`, such as `"lending:L4"`.

## Statements that must always hold

*The book is on the shelf or with a member, nowhere else* is true or false of a *single* state. It becomes `holds`:

```maude
  eq holds("lending:L4", book(Shelf.onShelf) SOUP) = true .
  eq holds("lending:L4", book(lentTo(MEMBER)) SOUP) = true .
  eq holds("lending:L4", SOUP) = false [owise] .
```

The check looks for a reachable state where `holds` is false. If there is one, the statement is broken, and the shortest way there is its **story**.

**Every `holds` answers in every state.** One equation must take a plain `SOUP`, usually `eq holds("<id>", SOUP) = true [owise] .` The linter reports a statement that answers *only* for some states (`holds-everywhere`).

## What a broken statement is called

| The statement belongs to | Declared as amended | Verdict |
|---|---|---|
| the spec being checked | (cannot be) | `HOLE` |
| an older spec | no | `BREAKS` |
| an older spec | yes | `AMENDS` |

The spec being checked is the one the check module names with `eq checked = "<spec>" .`

## Examples: scenarios

A spec often gives an example: *when Anna returns the book and Ben has a reservation, the book is held for Ben*. It becomes a **scenario**, true when the model agrees:

```maude
  eq scenario("a returned book with a reservation is held") =
    giveBack(Member.anna, book(lentTo(Member.anna)) reserved(Member.ben)) ==
      book(heldFor(Member.ben)) reserved(Member.ben) .
```

A scenario that is false gets the verdict `FAILS`: the spec's own example disagrees with the spec's model, so **one of the two is modelled wrong**.

## The words of a statement

`claim` gives the sentence that ends a story:

```maude
  eq claim("lending:L4") = "the book is on the shelf or with a member, nowhere else." .
```

Lower case, ending with a full stop, because it follows `Broken: lending:L4, `.

## When a statement changes

A statement and the model under its tag can come apart: the sentence is reworded or removed, or the model is edited while the sentence stays. `links` reports each case. See [drift](/spec-proof/concepts/drift/).

## The statement the kernel adds

One statement comes with the kernel: `agreement`, *no two statements say different things about one subject*. See [sayings and agreement](/spec-proof/concepts/sayings-and-agreement/).
