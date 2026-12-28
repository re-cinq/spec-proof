---
title: What spec-proof is
description: Specs written as small models, checked in every state they allow.
sidebar:
  order: 1
---

A spec says what a system does. A second spec, written months later, says what a new feature does. Somewhere the two disagree, and nobody notices until the code is written and a tester falls into the gap.

spec-proof finds that gap before any code exists. You write each spec a second time as a small model, and a machine looks at every state the model can reach.

## What it finds

| Finding | An example from the library specs |
|---|---|
| A newer spec breaks an older one without saying so | Lending says a member who asks for a book nobody has gets it. Reservations turns a member away from a held book. |
| A spec breaks its own statement | A book stays held for a member who gave the reservation up. |
| Two statements say different things about one subject | One says `POST /loans` answers 201, the other says 409, in the same state. |
| Something promised never happens | A held book is never collected. |
| A rule that can never fire | The model, or the world it starts from, is wrong. |
| A declared change that changes nothing | The spec claims to rewrite a statement it leaves alone. |

Each finding names the statements involved, lists the rules that lead to it, and tells it as a story:

```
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

## The parts

- **The kernel** is nine short [Maude](https://maude.cs.illinois.edu/) modules: state as a soup of facts, a clock, agreement between statements, a screen, a service, phrases, promises and the story teller. See the [kernel modules](/spec-proof/reference/kernel-modules/).
- **The command** `spec-proof` [checks, tells stories, keeps links and lints](/spec-proof/reference/cli/): `check`, `story`, `links`, `lint` and `vocabulary`, with `workspace` and `prompt` to hand a conversion to any agent tool.
- **The skill** `convert-spec` tells an agent how to turn a spec in prose into a model. It lives in `skills/convert-spec/SKILL.md`, ships in the package and in the image, and [runs under any agent tool](/spec-proof/reference/convert-spec-skill/).
- **A shared vocabulary**, yours to write: one folder of modules that name the things several specs talk about, so two specs that never mention each other can still be [found to disagree](/spec-proof/concepts/shared-vocabulary/).
- **Drift detection**: `links` reports a spec that was reworded, shortened or re-sectioned after its model was written, and fixes [what is safe to fix](/spec-proof/concepts/drift/).
- **The examples**: a lending library with planted findings in `examples/library/`, and the files the tutorials build in `examples/tutorials/`.

## What it is not

- It does not read prose. A person or an agent writes the model, and [link tags](/spec-proof/reference/link-tags/) tie every statement of the spec to the part of the model that states it, so a statement left out is reported.
- It does not test code. It checks specs against each other. Generating tests from a model is not built yet.
- It does not prove anything about worlds larger than the one you start it in. It walks every state reachable from the starting soup you give, and no others.

## Where to go next

- Run it: the [quick start](/spec-proof/start/quick-start/).
- Learn it by doing: [write your first model](/spec-proof/tutorials/write-your-first-model/).
