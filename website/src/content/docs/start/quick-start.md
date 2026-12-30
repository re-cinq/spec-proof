---
title: Quick start
description: Check the library example and read what it reports.
sidebar:
  order: 3
---

You will check two specs of a lending library, the second written on top of the first, and see the four things the check finds. You need the command [installed](/spec-proof/start/install/).

## 1. Check

```sh
spec-proof check examples/library/check.maude LIBRARY-CHECK
```

The report, with the stories left out here:

```report title="The report"
check of reservations
  walked    library: 36 states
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
  CONFLICT  two values for status of request POST /loans: lending:L6 against reservations:R8
holes
  BREAKS    lending:L3 (from library)
      member-borrows > member-reserves > member-returns > member-asks-for-held-book
      reaches: member(Member.anna) member(Member.ben) book(heldFor(Member.ben)) refused(Member.anna) reserved(Member.ben)
  AMENDS    lending:L4 (amended by reservations:R3; from library)
      member-borrows > member-reserves > member-returns
      reaches: member(Member.anna) member(Member.ben) book(heldFor(Member.ben)) reserved(Member.ben)
  ok        reservations:R3
  HOLE      reservations:R6 (from library)
      member-borrows > member-reserves > member-returns > member-cancels
      reaches: member(Member.anna) member(Member.ben) book(heldFor(Member.ben))
amendments
  needed    lending:L4 (amended by reservations:R3; as written it breaks reservations:R3; from library)
      member-borrows > member-reserves > member-returns
      reaches: without("lending:L4") member(Member.anna) member(Member.ben) book(Shelf.onShelf) reserved(Member.ben)
  needed    lending:L5 (amended by reservations:R7; as written it disagrees with what the spec says)
promises
  HOLE      reservations:R9 (from library)
      member-borrows > member-reserves > member-returns > member-cancels > member-asks-for-held-book > deadlock
      reaches: member(Member.anna) member(Member.ben) book(heldFor(Member.ben)) refused(Member.anna)
4 to settle
```

The command **exits 1**, because four **judgements** are left to settle: one `CONFLICT`, one `BREAKS` and two `HOLE`. The words in capitals are the [verdicts](/spec-proof/reference/verdicts/).

## 2. Read one story

```sh
spec-proof story examples/library/check.maude LIBRARY-CHECK library reservations:R6
```

```report title="The story of reservations:R6"
Given:
     Anna is a member.
     Ben is a member.
     The book is on the shelf.
1. A member borrows the book.
     Anna has the book.
2. Another member reserves the book.
     Ben has a reservation.
3. The member returns the book.
     The book is held for Ben.
4. The member gives the reservation up.
     Ben no longer has a reservation.
Broken: reservations:R6, a held book is held for a member who still has a reservation.
```

The spec says *a member may give a reservation up*, and it says *a held book is held for a member with a reservation*. It *never* says what happens to the held book when that member gives up. That is **a hole in the spec**, found before a line of code.

## 3. See that every statement is modelled

```sh
spec-proof links examples/library/*/spec.maude
```

Each line gives one statement, its line in the spec, its line in the model, and the rules and operators that state it. The last line counts them. Here are the first three lines and the last:

```report title="The links"
lending:L1  examples/library/lending/spec.md:7  examples/library/lending/spec.maude:21  member-borrows lend
lending:L2  examples/library/lending/spec.md:8  examples/library/lending/spec.maude:27  member-returns giveBack
lending:L3  examples/library/lending/spec.md:9  examples/library/lending/spec.maude:32
15 statements linked
```

## Next

- [Read your first story](/spec-proof/tutorials/read-your-first-story/) goes through this report line by line.
- [Write your first model](/spec-proof/tutorials/write-your-first-model/) starts from an empty file.
