---
title: Verdicts
description: Every verdict of the check, what it means and what settles it.
sidebar:
  order: 2
---

The check gives every judgement one verdict. Quiet ones are printed in lower case, loud ones in capitals.

| Verdict | Pass | Meaning | Settled |
|---|---|---|---|
| `ok` | all | an example agrees, a rule fires, a statement holds in every reachable state, a promise is kept | yes |
| `AMENDS` | agreement, holes | an older statement is broken or contradicted, and the spec declares which of its statements rewrites it | yes |
| `needed` | amendments | a declared amendment, left out, breaks one of the spec's own statements or disagrees with what it says | yes |
| `FAILS` | scenarios, promises | an example of the spec does not agree with its model, or a promise could not be checked | no |
| `DEAD` | rules | a rule fires in no state the model reaches | no |
| `CONFLICT` | agreement | two statements say different things about one subject, undeclared | no |
| `BREAKS` | holes | an older statement is broken and the spec does not say so | no |
| `HOLE` | holes, promises | the spec breaks its own statement, or a promise is not kept | no |
| `UNNEEDED` | amendments | a declared amendment changes nothing | no |

The last line of the report counts the judgements that are not settled. The command exits 1 while that count is above zero.

`AMENDS` is loud and settled at once: it is a change worth reading, and one the spec owns up to.

## What comes with a verdict

```
  BREAKS    lending:L3 (from library)
      member-borrows > member-reserves > member-returns > member-asks-for-held-book
      reaches: member(anna) member(ben) book(heldFor(ben)) refused(anna) reserved(ben)
      | Given:
      |      Anna is a member.
      ...
```

| Part | Meaning |
|---|---|
| the subject | a statement, a rule label, a scenario name, or a conflict in words |
| in brackets | `amended by <statement>`, a detail, and `from <start>` |
| the path | the labels of the rules that lead there, joined by `>`; a broken promise may end in `deadlock` |
| `reaches:` | the state reached, as a soup |
| lines with <code>&#124;</code> | the story, for a broken `holds` statement |

## What to do

| Verdict | What it tells you | What you do |
|---|---|---|
| `DEAD` | the model is wrong, or the start is too small | fix the model or the start until every rule fires |
| `FAILS` | the spec's example and the spec's model disagree | reread the statement; one of the two is modelled wrong |
| `UNNEEDED` | the spec claims a change it does not make | remove the declaration, or add the statement that shows why it is needed |
| `CONFLICT`, `BREAKS`, `HOLE` | the specs disagree, or the spec breaks its own rule | read the story, then decide (below) |

For each `CONFLICT`, `BREAKS` and `HOLE`, compare every step of the story with the spec's words.

- **A step the spec does not allow, or a missing step the spec requires:** the model is wrong. Fix the model.
- **Every step is what the specs say:** the finding is real. Settle it in the spec: say the change and declare it, or decide what the spec left open.

Never settle a finding by weakening a statement, declaring an amendment the spec does not make, or skipping the statement.

## A report with the other three

The library example shows `ok`, `AMENDS`, `needed`, `CONFLICT`, `BREAKS` and `HOLE`. The other three, from a small test model of a door:

```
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
