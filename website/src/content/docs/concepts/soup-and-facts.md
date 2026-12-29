---
title: Soup and facts
description: The state of any model is a soup of facts in braces.
sidebar:
  order: 1
---

A state is everything that is true at one moment. spec-proof writes it as a **soup**: facts side by side, in braces, in no order.

```maude
{ member(Member.anna) member(Member.ben) book(Shelf.onShelf) }
```

## Facts

A **fact** is a constructor of sort `Fact`. The ones several specs speak of are declared once, in the [shared vocabulary](/spec-proof/concepts/shared-vocabulary/); the library's are in `examples/library/vocabulary/library.maude`:

```maude
  sorts Member Shelf .
  ops Member.anna Member.ben : -> Member [ctor] .
  op Shelf.onShelf : -> Shelf [ctor] .
  op lentTo : Member -> Shelf [ctor] .

  op member : Member -> Fact [ctor] .
  op book : Shelf -> Fact [ctor] .
```

`book(Shelf.onShelf)` and `book(lentTo(Member.anna))` are two facts about the *one* book. A rule replaces one with the other.

## Matching a soup

The soup is associative and commutative with `none` as the empty soup. A pattern names the facts it cares about and a variable for the rest:

```maude
  eq holds("lending:L4", book(Shelf.onShelf) SOUP) = true .
```

This matches any state that contains `book(Shelf.onShelf)`, wherever it stands. `SOUP` takes everything else, and may be empty.

## What the kernel gives

| Operator | What it does |
|---|---|
| `has(fact, soup)` | true when the fact is in the soup |
| `added(before, after)` | the facts of the second soup the first lacks |
| `upTo(limit, count)` | the count plus one, stopping at the limit |
| `without("<spec>:<id>")` | a fact the check adds to take an older statement as written |
| `withdrawn("<spec>:<id>", soup)` | true when that fact is in the soup |

## Keep the world finite

The check walks every reachable state, so there must be **finitely many**.

- **A counter must stop.** Use `upTo(3, COUNT)`, never `s COUNT`.
- **A fact added twice must collapse.** `eq refused(MEMBER) refused(MEMBER) = refused(MEMBER) .`
- **Start small.** Two of each kind of thing is usually enough: one cannot show a conflict between two, and three seldom shows more than two.

A check that does not end within a minute almost always means the world grows without bound.

## Bookkeeping facts

Some statements forbid something: *a member who asks for a book nobody has gets it*. That can only be seen to break if being turned away leaves a trace. The library adds a fact only for that:

```maude
  *** bookkeeping for L3: a member who asked for the book was turned away
  op refused : Member -> Fact [ctor] .
```

Without such a fact the statement can *never* fail, and checks nothing. Mark **bookkeeping** with a comment, so a reader knows the spec does not speak of it.

## Time

A spec that speaks of time includes `CLOCK`, puts `now(0)` in the starting soup and compares against `now(TIME)` in its rules. The clock's own rule `time-passes` moves time on and stops at `horizon`, which is 6 unless the check module says `eq horizon = 4 .` Keep the horizon just past the longest wait the spec names.
