---
title: The check file
description: The one file that says which spec is checked, on top of which others, and from where.
sidebar:
  order: 8
---

Spec models carry no `load` lines. **One file per check**, `check.maude`, loads the kernel and the models, and says where a search starts.

```maude
*** What the check of the reservations spec runs: the kernel, the shared words, the specs, where a search starts.
load ../../kernel/all.maude
load vocabulary/all.maude
load lending/spec.maude
load reservations/spec.maude

mod LIBRARY-CHECK is
  including RESERVATIONS .
  including STORY .

  vars SOUP : Soup .

  eq checked = "reservations" .
  eq start("library") = member(Member.anna) member(Member.ben) book(Shelf.onShelf) .
  eq said(SOUP) = lendingSaid(SOUP) ;; reservationsSaid(SOUP) .
endm
```

The first line reaches the kernel by a relative path, which works inside this repository. In a repository of your own, write `load spec-proof.maude`: the command tells [Maude](https://maude.cs.illinois.edu/) where the kernel it was installed with is.

## The four things it states

| Line | What it says |
|---|---|
| `load ...` | The kernel first, then each older spec, then the spec being checked. |
| `eq checked = "<spec>" .` | Whose check this is. Statements named `"<spec>:..."` are its own; a broken one is a `HOLE`. All others are older; a broken one is `BREAKS` or `AMENDS`. |
| `eq start("<name>") = ... .` | A soup the search starts from. At least one. |
| `eq said(SOUP) = ... .` | The sayings of every loaded spec, joined. Leave it out when no spec says anything about a screen or a service. |

The module includes the model of the checked spec and `STORY`. It is **the name you give the command**:

```sh
spec-proof check examples/library/check.maude LIBRARY-CHECK
```

## Choosing a start

Choose the **smallest world** in which *every* rule can fire.

- Two of each kind of thing is usually enough.
- A rule reported `DEAD` often means the start lacks something the rule needs.
- Add a second `start` *only* when one world cannot reach everything. The check walks from each, and a rule is alive when it fires from any of them.

## Why one file per check

The same older model is loaded by many checks, each with its own newer spec on top. Keeping `load` out of the models means **none of them decides what it is combined with**.

[Maude](https://maude.cs.illinois.edu/) finds files relative to the folder of the file it was given, so the `load` paths are relative to `check.maude`.

A model too long for one file is cut into parts, and a part by kind; `check.maude` then loads each part and its kind files. See [Parts and file kinds](/spec-proof/concepts/parts-and-file-kinds/).
