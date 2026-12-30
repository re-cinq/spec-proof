---
title: Settle the findings
description: Take the library example from four findings to none, by changing the spec and declaring what it changes.
sidebar:
  order: 4
---

You will settle the four findings of the library example. Three are settled by saying, in the spec, what it changes. One is a real hole and needs a decision. The finished files are in `examples/tutorials/library-settled/`. You need to have read [build on an older spec](/spec-proof/tutorials/build-on-an-older-spec/).

The four, from `spec-proof check examples/library/check.maude LIBRARY-CHECK`:

| Verdict | Statement | In one line |
|---|---|---|
| `CONFLICT` | `lending:L6` against `reservations:R8` | 201 or 409 for a held book |
| `BREAKS` | `lending:L3` | a member is turned away from a book nobody has |
| `HOLE` | `reservations:R6` | a book stays held for a member with no reservation |
| `HOLE` | `reservations:R9` | a held book is never collected |

The older spec, lending, is **not touched**. Only `reservations/spec.md` and its model change.

## 1. The conflict: say the change

R8 means to change the answer. The spec did not say so. Say it in the words:

```md
- Asking for a held book answers 409, instead of 201.
```

and declare it in the model, beside the other declaration:

```maude
  eq amendedBy("lending:L5") = "reservations:R7" .
  eq amendedBy("lending:L6") = "reservations:R8" .
```

The words of R8 changed, so its link is broken (`statement-reworded` or `statement-removed`). Write the tag with the line number again, `@stmt R8 @L14 ...`, and let `spec-proof links --fix` stamp the new hash.

## 2. The break: say the change, and show it is needed

R5 turns a member away from a held book. Lending's L3 says a member who asks for a book nobody has gets it. The spec means the change, so say it:

```md
- Another member who asks for a held book is turned away, instead of getting it.
```

L3 is behaviour, *not* a saying. For the check to see that the change is needed, the model has to say what would happen under lending as written, and give R5 a statement that can break:

```maude
  *** bookkeeping for R5: the book went to another member than the one it was held for
  op passedOver : Member -> Fact [ctor] .
  eq passedOver(MEMBER) passedOver(MEMBER) = passedOver(MEMBER) .
```

```maude
  *** @stmt R5 @L11 another member who asks for a held book is turned away, instead of getting it
  op askFor : Member Soup -> Soup .
  ceq askFor(MEMBER, SOUP) = refused(MEMBER) SOUP if not withdrawn("lending:L3", SOUP) .
  eq askFor(MEMBER, book(heldFor(OTHER)) SOUP) = book(lentTo(MEMBER)) passedOver(OTHER) SOUP [owise] .
  crl [member-asks-for-held-book] : { member(MEMBER) book(heldFor(OTHER)) SOUP } =>
    { askFor(MEMBER, member(MEMBER) book(heldFor(OTHER)) SOUP) }
    if MEMBER =/= OTHER /\ not has(refused(MEMBER), SOUP) .
  eq amendedBy("lending:L3") = "reservations:R5" .
  eq holds("reservations:R5", passedOver(MEMBER) SOUP) = false .
  eq holds("reservations:R5", SOUP) = true [owise] .
```

- `askFor` is the **effect**. With the amendment in force the member is refused. With lending as written (`[owise]`), the member gets the book and the holder is passed over.
- `passedOver` is **bookkeeping**: a fact that exists only so a statement can see something happen. The equation above it makes two of the same collapse into one, so the world stays finite.
- R5's statement breaks when anybody is passed over.

All of this sits under one tag with no blank line in between, because one statement states it all. Add the phrases:

```maude
  eq say(passedOver(MEMBER)) = "The book goes to another member than " + called(MEMBER) + "." .
  eq claim("reservations:R5") = "a held book goes to nobody but the member it is held for." .
```

## 3. The hole: decide

R6 is not a change to declare. The spec **contradicts itself**: a member may give a reservation up, and a held book must be held for a member with a reservation. Somebody has to decide what happens to the held book. A sensible answer: it goes back on the shelf.

```md
- A member gives a reservation up, and a book held for that member goes back on the shelf.
```

```maude
  *** @stmt R2 @L8 a member gives a reservation up, and a book held for that member goes back on the shelf
  op release : Member Soup -> Soup .
  eq release(MEMBER, book(heldFor(MEMBER)) SOUP) = book(Shelf.onShelf) SOUP .
  eq release(MEMBER, SOUP) = SOUP [owise] .
  rl [member-cancels] : { reserved(MEMBER) SOUP } => { release(MEMBER, SOUP) } .
```

This is the one finding where the answer was not in either spec. The model did not invent it. The check asked the question, and **a person answered it in the spec**.

## 4. The promise settles itself

R9 was broken by the same path: the book held for a member who gave up, and nothing more could happen. With step 3 that state no longer exists.

## 5. Link, lint, check

```sh
spec-proof links --fix examples/tutorials/library-settled/reservations/spec.maude
spec-proof lint --load examples/tutorials/library-settled/check.maude kernel/*.maude \
  examples/library/vocabulary/library.maude examples/library/lending/spec.maude \
  examples/tutorials/library-settled/reservations/spec.maude \
  examples/tutorials/library-settled/check.maude
spec-proof check examples/tutorials/library-settled/check.maude LIBRARY-SETTLED-CHECK
```

The report, with the stories left out:

```report
check of reservations
  walked    library: 28 states
scenarios
  ok        a borrowed book is with its borrower
  ok        a returned book with a reservation is held
rules
  ok        holder-collects
  ok        member-asks-for-held-book
  ok        member-borrows
  ok        member-cancels
  ok        member-reserves
  ok        member-returns
agreement
  AMENDS    taken twice for slot book.action of screen borrow: lending:L5 against reservations:R7 (amended by reservations:R7)
  AMENDS    two values for status of request POST /loans: lending:L6 against reservations:R8 (amended by reservations:R8)
holes
  AMENDS    lending:L3 (amended by reservations:R5; from library)
      member-borrows > member-reserves > member-returns > member-asks-for-held-book
      reaches: member(Member.anna) member(Member.ben) book(heldFor(Member.ben)) refused(Member.anna) reserved(Member.ben)
  AMENDS    lending:L4 (amended by reservations:R3; from library)
      member-borrows > member-reserves > member-returns
      reaches: member(Member.anna) member(Member.ben) book(heldFor(Member.ben)) reserved(Member.ben)
  ok        reservations:R3
  ok        reservations:R5
  ok        reservations:R6
amendments
  needed    lending:L4 (amended by reservations:R3; as written it breaks reservations:R3; from library)
      member-borrows > member-reserves > member-returns
      reaches: without("lending:L4") member(Member.anna) member(Member.ben) book(Shelf.onShelf) reserved(Member.ben)
  needed    lending:L3 (amended by reservations:R5; as written it breaks reservations:R5; from library)
      member-borrows > member-reserves > member-returns > member-asks-for-held-book
      reaches: without("lending:L3") member(Member.anna) member(Member.ben) book(lentTo(Member.anna)) reserved(Member.ben) passedOver(Member.ben)
  needed    lending:L5 (amended by reservations:R7; as written it disagrees with what the spec says)
  needed    lending:L6 (amended by reservations:R8; as written it disagrees with what the spec says)
promises
  ok        reservations:R9
nothing to settle
```

The command now **exits with code 0**. The findings did *not* disappear: the four `AMENDS` lines are still there, with their stories. They are now changes the spec says it makes, and each is shown to be `needed`.

## What not to do

A finding can be silenced in three cheap ways: weaken the statement until it always holds, declare an amendment the spec's words do not make, or skip the statement. Each makes **the report green and the spec no better**. The check catches two of them: an amendment that changes nothing comes back `UNNEEDED`, and a statement skipped without a `@skip` reason is reported by `links`.

## Next

- [Model a screen and a service](/spec-proof/tutorials/model-a-screen-and-a-service/).
