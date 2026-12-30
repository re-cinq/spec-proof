---
title: Model a screen and a service
description: Say what a display shows and what a request answers, and see two statements disagree.
sidebar:
  order: 5
---

You will add a display, a pay button and a payment request to the gate of the [first model](/spec-proof/tutorials/write-your-first-model/), and see the check catch two statements that give one label two values. The finished files are in `examples/tutorials/gate/`.

## 1. Four more statements

Add to `spec.md`:

```md
- The display shows Go while the gate is open, and Pay otherwise.
- Paying answers 200 at a shut gate, and 409 otherwise.
- The pay button shows Pay now at a shut gate, and is hidden otherwise.
- The display shows Welcome while the gate is open.
```

The first and the last **cannot both be true**. Leave that in for now.

## 2. Sayings

A statement about a screen or a service is not a rule and not an invariant. It is a **[saying](/spec-proof/concepts/sayings-and-agreement/)**: in this state, this statement gives this subject this value.

```maude
shows(statement, part, property, value)
hides(statement, part)
answers(statement, request, property, value)
```

Protect the two kernel modules at the top of `GATE`:

```maude
  including SOUP .
  protecting SCREEN .
  protecting SERVICE .
  protecting PHRASES .
```

Then write one operator that gives everything the spec says in a state:

```maude
  *** @stmt G4 @L10 the display shows Go while the gate is open, and Pay otherwise
  *** @stmt G5 @L11 paying answers 200 at a shut gate, and 409 otherwise
  *** @stmt G6 @L12 the pay button shows Pay now at a shut gate, and is hidden otherwise
  *** @stmt G7 @L13 the display shows Welcome while the gate is open
  op gateSaid : Soup -> Sayings .
  eq gateSaid(gate(Gate.shut) SOUP) =
    shows("gate:G4", "display", "label", "Pay") ;; answers("gate:G5", "POST /payments", "status", "200") ;;
    shows("gate:G6", "pay-button", "label", "Pay now") .
  eq gateSaid(SOUP) =
    shows("gate:G4", "display", "label", "Go") ;; answers("gate:G5", "POST /payments", "status", "409") ;;
    hides("gate:G6", "pay-button") ;; shows("gate:G7", "display", "label", "Welcome") [owise] .
```

Sayings are joined with `;;`. Four statements stated by one block get four tag lines, one under the other.

A screen here is **structure only**: a part named `display` with a property `label`, without pixels and without a framework. A part that is not there in some state is said with `hides`, as the pay button is while the gate is open.

## 3. Tell the check what is said

The check module joins the sayings of every loaded spec in `said`:

```maude
mod GATE-CHECK is
  including GATE .
  including STORY .

  vars SOUP : Soup .

  eq checked = "gate" .
  eq start("two visitors") = outside(Visitor.anna) outside(Visitor.ben) gate(Gate.shut) .
  eq said(SOUP) = gateSaid(SOUP) .
endm
```

With two specs it reads `lendingSaid(SOUP) ;; reservationsSaid(SOUP)`.

## 4. Check

```sh
spec-proof links --fix examples/tutorials/my-gate/spec.maude
spec-proof check examples/tutorials/my-gate/check.maude GATE-CHECK
```

```report
check of gate
  walked    two visitors: 8 states
rules
  ok        visitor-pays
  ok        visitor-walks-in
agreement
  CONFLICT  two values for label of screen display: gate:G4 against gate:G7
holes
  ok        gate:G3
1 to settle
```

G4 and G7 give the label of one part two values in one state. The check looked at what is said in *every* one of the 8 states, so a conflict that only shows up after three steps is found as well.

## 5. Settle it

Both statements are in one spec, so there is nothing to amend: **one of them is wrong**. Remove the Welcome line from `spec.md`, its tag and its saying from the model, and check again:

```report
check of gate
  walked    two visitors: 8 states
rules
  ok        visitor-pays
  ok        visitor-walks-in
holes
  ok        gate:G3
nothing to settle
```

The `agreement` section is gone because nothing disagrees.

## 6. A hidden part cannot show anything

Every `shows` also says that its part is there. So a statement that gives a hidden part a label **disagrees with the statement that hides it**, even though one speaks of a label and the other of the part itself. Suppose the spec also said that the pay button reads Paid while the gate is open, as a statement G7:

```maude
    hides("gate:G6", "pay-button") ;; shows("gate:G7", "pay-button", "label", "Paid") [owise] .
```

```report
agreement
  CONFLICT  two values for presence of screen pay-button: gate:G6 against gate:G7
```

The pay button cannot be hidden and read Paid in one state. Take the line out again before you go on.

## The four kinds of conflict

| The report says | What happened |
|---|---|
| `two values` | one subject, one property, two values: a label that reads Go and Welcome, or a part that is hidden and shown |
| `taken twice` | two subjects hold one value of a property only one may hold: two parts in one `slot` |
| `leads nowhere` | a `link` or a `redirect` names a page or a request no spec defines |
| `cannot happen` | an `action` names a rule that cannot fire in the state where the part or the request offers it |

When there are several things of one kind, each with its own screen, name the part per thing, such as `"toolbar of " + called(JOB)`. A slot holds *one* part in the whole world, so two jobs with a plain `"toolbar"` would conflict with each other.

## Next

- [Promise what happens in the end](/spec-proof/tutorials/promise-what-happens-in-the-end/).
