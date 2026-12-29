---
title: Amendments
description: How a newer spec changes an older one without editing it, and how the check tells whether the change is real.
sidebar:
  order: 4
---

A newer spec often changes what an older one says. spec-proof *never* edits the older model. The newer model **declares** the change, and the check tests the declaration.

```maude
  eq amendedBy("lending:L4") = "reservations:R3" .
```

Read: lending's statement L4 is rewritten by reservations' statement R3.

## What a declaration does

When an older statement breaks, or two sayings disagree, the verdict depends on the declaration:

| | Not declared | Declared |
|---|---|---|
| An older statement breaks | `BREAKS`, to settle | `AMENDS`, settled |
| Two sayings disagree | `CONFLICT`, to settle | `AMENDS`, settled |

A declaration settles **only its own pair**. `amendedBy("lending:L5") = "reservations:R7"` says nothing about a conflict between L5 and any other statement.

## The check does not take your word

For every declared **amendment** the check asks: is it needed? There are two ways it finds out.

**The older statement is behaviour.** The newer model overrides an effect, guarded by `withdrawn`:

```maude
  ceq giveBack(MEMBER, book(lentTo(MEMBER)) reserved(OTHER) SOUP) = book(heldFor(OTHER)) reserved(OTHER) SOUP
    if not withdrawn("lending:L4", SOUP) .
```

The check adds `without("lending:L4")` to the starting soup. The guard is then false, the override is off, and the older behaviour is back. The check walks again and looks for a break of one of the newer spec's own statements.

**The older statement is a saying.** The newer statement gives the same subject another value. The check sees the two disagree, and that disagreement is the evidence.

| Verdict | Meaning |
|---|---|
| `needed` | Left as written, the older statement breaks one of the spec's own, or disagrees with what the spec says. The declaration is true. |
| `UNNEEDED` | Nothing changes when it is left as written. The spec claims a change it does not make. |

`UNNEEDED` is left to settle: remove the declaration, or add the statement that shows why it is needed.

## When to declare

Declare an amendment *only* where the spec's words say it changes or replaces something: "instead of", "no longer", "moves to".

If the spec does not mean to change the older one, declare nothing. The check must be allowed to report the break. An amendment declared only to turn `BREAKS` into `AMENDS` hides **the very thing the tool exists to find**.

## Walk-through

[Build on an older spec](/spec-proof/tutorials/build-on-an-older-spec/) reads the library's amendments line by line, and [settle the findings](/spec-proof/tutorials/settle-the-findings/) adds two more.
