---
title: Build on an older spec
description: How the reservations model changes what lending says without editing it.
sidebar:
  order: 3
---

You will see how a newer spec is modelled on top of an older one, and how it says which older statements it rewrites. This tutorial reads `examples/library/`; you write nothing. You need to have read [your first story](/spec-proof/tutorials/read-your-first-story/).

## 1. The older model leaves a door open

Lending says what returning a book does. It does *not* write that into the rule. The rule calls an operator, and the operator's equation is marked `[owise]`, "unless something more specific applies":

```maude
  *** @stmt L2 @19e80632 the member who has the book returns it, and it is back on the shelf
  op giveBack : Member Soup -> Soup .
  eq giveBack(MEMBER, book(lentTo(MEMBER)) SOUP) = book(Shelf.onShelf) SOUP [owise] .
  rl [member-returns] : { book(lentTo(MEMBER)) SOUP } => { giveBack(MEMBER, book(lentTo(MEMBER)) SOUP) } .
```

`giveBack` is the door. Anything **a later spec may want to change** is written this way.

## 2. The newer model includes the older one

```maude
mod RESERVATIONS is
  including LENDING .
  including PROMISE .

  op heldFor : Member -> Shelf [ctor] .
  op reserved : Member -> Fact [ctor] .
```

It reuses lending's facts and adds its own. Defining a second fact for something lending already has would make the two specs talk past each other, and **no contradiction between them could be found**.

## 3. It walks through the door

Reservations says: *a returned book with a reservation is held for the member who reserved it*. That is a second, more specific equation for `giveBack`:

```maude
  *** @stmt R3 @3b81245d a returned book with a reservation is held for the member who reserved it
  ceq giveBack(MEMBER, book(lentTo(MEMBER)) reserved(OTHER) SOUP) = book(heldFor(OTHER)) reserved(OTHER) SOUP
    if not withdrawn("lending:L4", SOUP) .
  eq amendedBy("lending:L4") = "reservations:R3" .
  eq holds("reservations:R3", book(Shelf.onShelf) reserved(MEMBER) SOUP) = false .
  eq holds("reservations:R3", SOUP) = true [owise] .
```

Four lines, four jobs:

1. The first line is the override: when somebody has a reservation, the book is held, not shelved.
2. The guard `not withdrawn("lending:L4", SOUP)` lets the check switch the override off.
3. The third line is the declaration that R3 rewrites L4. L4 says the book is on the shelf or with a member, nowhere else, and "held" is a third place.
4. The last two lines are R3's own statement, which breaks when a book is on the shelf while somebody has a reservation.

## 4. What the check does with it

In the `holes` section, L4 breaks, and because it is *declared* the verdict is `AMENDS`:

```report
  AMENDS    lending:L4 (amended by reservations:R3; from library)
      member-borrows > member-reserves > member-returns
      reaches: member(Member.anna) member(Member.ben) book(heldFor(Member.ben)) reserved(Member.ben)
```

In the `amendments` section, the check asks whether the declaration is true. It adds the fact `without("lending:L4")` to the start, which switches the override off, and looks for a break of one of the newer spec's own statements:

```report
  needed    lending:L4 (amended by reservations:R3; as written it breaks reservations:R3; from library)
      member-borrows > member-reserves > member-returns
      reaches: without("lending:L4") member(Member.anna) member(Member.ben) book(Shelf.onShelf) reserved(Member.ben)
```

With lending as written, the returned book goes to the shelf while Ben has a reservation, which breaks R3. So the change is `needed`.

## 5. The other kind: a saying

L5 says what the book page shows. R7 says the page shows Held while the book is held. Both put something in the slot `book.action`, and a slot holds *one* thing. Here there is no effect to override. The two **sayings** disagree, and the declaration settles that pair:

```maude
  eq amendedBy("lending:L5") = "reservations:R7" .
```

```report
  AMENDS    taken twice for slot book.action of screen borrow: lending:L5 against reservations:R7 (amended by reservations:R7)
```

## 6. What was not declared

Reservations declares two changes. The check found **two more it did not declare**: `CONFLICT` on `POST /loans` and `BREAKS` on `lending:L3`. Nobody wrote them down because nobody saw them. That is what the tool is for.

## The rule of thumb

Declare an **amendment** *only* where the spec's words say it changes something: "instead of", "no longer", "moves to". If the spec does not mean to change the older one, declare nothing, and let the check report the break.

## Next

- [Settle the findings](/spec-proof/tutorials/settle-the-findings/).
- The concept page on [amendments](/spec-proof/concepts/amendments/).
