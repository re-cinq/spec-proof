---
title: Read your first story
description: Go through the report of the library example and tell a hole from a declared change.
sidebar:
  order: 1
---

You will read the check of the library example and know what each section tells you. You need the command [installed](/spec-proof/start/install/) and five minutes.

## 1. The two specs

`examples/library/lending/spec.md` is the older spec, six statements:

```md
- A member borrows the book from the shelf.
- The member who has the book returns it, and it is back on the shelf.
- A member who asks for a book that nobody has gets it.
- The book is on the shelf or with a member, nowhere else.
- The book page shows On loan while a member has the book, and Borrow otherwise.
- Asking for the book answers 409 while a member has it, and 201 otherwise.
```

`examples/library/reservations/spec.md` builds on it with ten more. A member reserves the book while another has it, and a returned book is then held for that member.

Each spec has its **model** beside it, `spec.maude`. One file, `examples/library/check.maude`, says which spec is checked and where the search starts: two members, and the book on the shelf.

## 2. Run the check

```sh
spec-proof check examples/library/check.maude LIBRARY-CHECK
```

The first lines say what was checked and how much was walked:

```
check of reservations
  walked    library: 36 states
```

`library` is the name of the starting soup. From it the two specs allow 36 different states, and the check looked at *every* one.

## 3. Scenarios and rules

```
scenarios
  ok        a borrowed book is with its borrower
  ok        a returned book with a reservation is held
rules
  ok        holder-collects
  ...
```

A **scenario** is an example the spec gives, and `ok` means the model agrees with it. A rule is `ok` when it fires in at least one state. A rule that never fires is `DEAD`: nothing the model says about it was checked.

## 4. Agreement

```
agreement
  AMENDS    taken twice for slot book.action of screen borrow: lending:L5 against reservations:R7 (amended by reservations:R7)
  CONFLICT  two values for status of request POST /loans: lending:L6 against reservations:R8
```

Both lines are about what the specs say of a screen and a service.

- The first: lending puts a Borrow button in the slot `book.action`, and reservations puts a Held label in the same slot. Reservations declares that R7 rewrites L5, so this is **a change the spec owns up to**: `AMENDS`, settled.
- The second: while the book is held, lending answers 201 to `POST /loans` and reservations answers 409. *No* statement declares the change: `CONFLICT`, to settle.

## 5. Holes

```
holes
  BREAKS    lending:L3 (from library)
      member-borrows > member-reserves > member-returns > member-asks-for-held-book
      reaches: member(Member.anna) member(Member.ben) book(heldFor(Member.ben)) refused(Member.anna) reserved(Member.ben)
      | Given:
      |      Anna is a member.
      |      Ben is a member.
      |      The book is on the shelf.
      | 1. A member borrows the book.
      |      Anna has the book.
      | 2. Another member reserves the book.
      |      Ben has a reservation.
      | 3. The member returns the book.
      |      The book is held for Ben.
      | 4. Another member asks for the held book.
      |      Anna asks for the book and is turned away.
      | Broken: lending:L3, a member who asks for a book that nobody has gets it.
```

Under a finding you get three things: the labels of the rules that lead to it, the state reached, and the **story**.

The word in capitals says whose statement broke:

| Verdict | Whose statement | Declared? |
|---|---|---|
| `BREAKS` | an older spec's | no |
| `AMENDS` | an older spec's | yes, by `amendedBy` |
| `HOLE` | the checked spec's own | cannot be declared |

`lending:L3` is `BREAKS`: nobody has a held book, Anna asks for it, and she is turned away. Reservations never says it changes that.

`reservations:R6` is `HOLE`: the spec **contradicts itself**. You read its story in the [quick start](/spec-proof/start/quick-start/).

## 6. Amendments

```
amendments
  needed    lending:L4 (amended by reservations:R3; as written it breaks reservations:R3; from library)
  needed    lending:L5 (amended by reservations:R7; as written it disagrees with what the spec says)
```

For every change the spec declares, the check asks: is it *needed*? It takes the older statement as written, leaves the newer one out, and looks for a break. `needed` means the declaration is true. `UNNEEDED` would mean the spec claims a change it does not make.

## 7. Promises

```
promises
  HOLE      reservations:R9 (from library)
      member-borrows > member-reserves > member-returns > member-cancels > member-asks-for-held-book > deadlock
      reaches: member(Member.anna) member(Member.ben) book(heldFor(Member.ben)) refused(Member.anna)
```

R9 promises that a held book is collected in the end. The path shows a way it *never* is: the book is held for Ben, Ben gives up, and then nothing more can happen (`deadlock`) while the book is still held.

## 8. The last line

```
4 to settle
```

The command **exits 1** while anything is left to settle, and 0 with `nothing to settle`. That exit code is what a pipeline reads.

## Next

- [Write your first model](/spec-proof/tutorials/write-your-first-model/) from an empty file.
- [Settle the findings](/spec-proof/tutorials/settle-the-findings/) takes this report to `nothing to settle`.
