---
title: Verdicts
description: The one word at the start of every report line, in plain words, with an example of each.
sidebar:
  order: 2
---

Every line of the report starts with one word, the **verdict**. It answers a single question: is this line fine, or does somebody have to do something?

The examples below come from the library. The older spec, lending, says how a book is borrowed and returned. The newer spec, reservations, adds that a returned book can be held for the member who reserved it.

## Verdicts that mean the line is fine

With these three, nobody has to do anything.

| Word | In plain words | In the library |
|---|---|---|
| `ok` | Checked, and it holds everywhere. | No path leads to a book on the shelf while somebody has a reservation. |
| `AMENDS` | The new spec contradicts the old one, and it says so. A change made on purpose. | Lending says *the book is on the shelf or with a member*. Reservations adds a third place, "held", and declares that it rewrites that sentence. |
| `needed` | The tool tested that claim: with the old sentence left as it was, something does go wrong. The declared change is real. | With lending as written, a returned book goes to the shelf while Ben still has a reservation. |

`AMENDS` is printed in capitals although it is fine, because a change to an older spec is worth reading even when it is meant.

## Verdicts that mean somebody has to act

Each of these six counts towards the last line of the report, such as `4 to settle`. The command **exits 1** while that count is above zero.

| Word | In plain words | Example |
|---|---|---|
| `BREAKS` | The new spec contradicts the old one and does **not** say so. Probably nobody noticed. | Lending says *a member who asks for a book nobody has gets it*. Reservations turns Anna away from a held book. |
| `CONFLICT` | Two sentences give one screen or one request two different answers at the same moment. | For a held book, lending answers `POST /loans` with 201 and reservations with 409. |
| `HOLE` | The new spec contradicts **itself**, or promises something that never happens. | Ben gives his reservation up, and the book stays held for him for ever. |
| `FAILS` | The spec gives an example, and the model of that same spec disagrees with it. One of the two is written wrong. | A door spec whose example says *an open door is shut*. |
| `DEAD` | Something the spec says can happen never can, from where the check starts. Nothing about it was checked. | *Someone locks the door*, in a world that starts with no lock. |
| `UNNEEDED` | The spec says it changes an old sentence, but nothing is different with the old sentence left alone. A change claimed and not made. | The door spec declares it rewrites a sentence about the hall, and does nothing the hall forbids. |

`AMENDS` and `BREAKS` are the *same* event: an old sentence is no longer true. The only difference is whether the new spec owns up to it.

The last three do not occur in the library. They come from a small test model of a door, whose report is [at the end of this page](#a-report-with-the-other-three).

## All nine at a glance

The report has six sections, called **passes**. This table says which pass gives which verdict.

| Verdict | Given in the pass | Counts as settled |
|---|---|---|
| `ok` | all | yes |
| `AMENDS` | agreement, holes | yes |
| `needed` | amendments | yes |
| `FAILS` | scenarios, promises | no |
| `DEAD` | rules | no |
| `CONFLICT` | agreement | no |
| `BREAKS` | holes | no |
| `HOLE` | holes, promises | no |
| `UNNEEDED` | amendments | no |

In a promise, `FAILS` means [Maude](https://maude.cs.illinois.edu/) could not check the formula at all, and the report prints what it answered.

## What comes with a verdict

```report
  BREAKS    lending:L3 (from library)
      member-borrows > member-reserves > member-returns > member-asks-for-held-book
      reaches: member(Member.anna) member(Member.ben) book(heldFor(Member.ben)) refused(Member.anna) reserved(Member.ben)
      | Given:
      |      Anna is a member.
      ...
```

| Part | Meaning |
|---|---|
| after the verdict | what the line is about: a sentence of a spec by its name (`lending:L3`), a rule, an example, or a conflict in words |
| in brackets | which sentence rewrites it (`amended by ...`), a reason, and the starting world the path leaves from (`from library`) |
| the line with `>` | the steps that lead there, by the names of the rules; a broken promise may end in `deadlock`, where nothing more can happen |
| `reaches:` | the state at the end of those steps, as a list of facts |
| lines with <code>&#124;</code> | the same steps told as a **story**, for a sentence that must always hold |

## What to do

| Verdict | What you do |
|---|---|
| `DEAD` | The model is wrong, or the starting world is too small. Fix one of them until every rule can happen. |
| `FAILS` | Reread the sentence and its example. One of the two is modelled wrong. |
| `UNNEEDED` | Remove the claim that the spec changes the old sentence, or add the sentence that shows why the change matters. |
| `CONFLICT`, `BREAKS`, `HOLE` | Read the story, then decide (below). |

For each `CONFLICT`, `BREAKS` and `HOLE`, compare every step of the story with the words of the specs.

- **A step the specs do not allow, or a step missing that they require:** the model is wrong. Fix the model.
- **Every step is what the specs say:** the finding is real. Settle it in the spec. Either say the change in words and declare it, which turns `BREAKS` or `CONFLICT` into `AMENDS`, or decide what the spec left open, which closes a `HOLE`. [Settle the findings](/spec-proof/tutorials/settle-the-findings/) does all of this on the library.

A finding can be made to disappear without being settled: loosen the sentence until it is always true, claim a change the spec's words do not make, or leave the sentence out of the model. *None* of these is a fix, because the report turns green while the spec stays as wrong as it was.

## A report with the other three

The door model is three lines of spec: a door opens, someone locks an open door, and in the end the door is open. Its check starts with a shut door and no lock.

```report
check of door
  walked    shut: 2 states
scenarios
  FAILS     an open door is shut
rules
  DEAD      door-locks (fires in no state the model reaches)
  ok        door-opens
holes
  ok        door:D1
amendments
  UNNEEDED  hall:H1 (amended by door:D1; nothing changes when it is left as written)
promises
  ok        door:D2
3 to settle
```
