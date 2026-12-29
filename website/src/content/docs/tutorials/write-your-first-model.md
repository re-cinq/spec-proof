---
title: Write your first model
description: Turn a three-line spec into a mathematical model, find the mistake in it, and fix it.
sidebar:
  order: 2
---

You will write the model of a small spec, see the check find a hole in it, read the story and fix it. You need the command [installed](/spec-proof/start/install/). The finished files are in `examples/tutorials/gate/`; to follow along, work in a folder of your own next to it, such as `examples/tutorials/my-gate/`.

## 1. The spec

`spec.md`:

```md
# Gate

A gate lets in the visitors who paid.

## G: Paying and walking in

- A visitor outside pays at a shut gate, and the gate opens for that visitor.
- A visitor walks in through the open gate, and the gate shuts.
- Nobody is inside without having paid.
```

Every list item is one **statement**. Give them ids in order: G1, G2, G3.

## 2. The things and the facts

`spec.maude` starts with a comment saying what the file holds, the name of the spec, and the module:

```maude
*** A gate lets in the visitors who paid.
*** @spec gate spec.md
mod GATE is
  including SOUP .
  protecting PHRASES .

  sorts Visitor Gate .
  ops Visitor.anna Visitor.ben : -> Visitor [ctor] .
  op Gate.shut : -> Gate [ctor] .
  op openFor : Visitor -> Gate [ctor] .

  op outside : Visitor -> Fact [ctor] .
  op inside : Visitor -> Fact [ctor] .
  op paid : Visitor -> Fact [ctor] .
  op gate : Gate -> Fact [ctor] .

  vars VISITOR OTHER : Visitor .
  vars SOUP : Soup .

  op called : Visitor -> String .
  eq called(Visitor.anna) = "Anna" .
  eq called(Visitor.ben) = "Ben" .
```

`called` gives each visitor a name for the stories. A state is a [soup of facts](/spec-proof/concepts/soup-and-facts/): `outside(Visitor.anna) outside(Visitor.ben) gate(Gate.shut)`. Two visitors are enough, because *one* visitor cannot show what happens between two.

## 3. What can happen: rules

G1 and G2 say something can happen, so each becomes a [rule](/spec-proof/concepts/rules/) with a label. The tag above a rule says which statement it states; `@L7` is the statement's line in `spec.md`.

```maude
  *** @stmt G1 @L7 a visitor outside pays at a shut gate, and the gate opens for that visitor
  rl [visitor-pays] : { outside(VISITOR) gate(Gate.shut) SOUP } =>
    { outside(VISITOR) paid(VISITOR) gate(openFor(VISITOR)) SOUP } .

  *** @stmt G2 @L8 a visitor walks in through the open gate, and the gate shuts
  rl [visitor-walks-in] : { outside(VISITOR) gate(openFor(OTHER)) SOUP } =>
    { inside(VISITOR) gate(Gate.shut) SOUP } .
```

Read a **rule** as: a state that looks like the left side can become the right side. `SOUP` stands for whatever else is in the state.

## 4. What must always be true: a statement

G3 says something is *never* the case, so it becomes `holds`, with an answer for every soup:

```maude
  *** @stmt G3 @L9 nobody is inside without having paid
  eq holds("gate:G3", inside(VISITOR) SOUP) = has(paid(VISITOR), SOUP) .
  eq holds("gate:G3", SOUP) = true [owise] .
```

The first line: when somebody is inside, G3 holds exactly when that visitor has paid. The second: in any other state it holds.

## 5. The words

A story is told in **phrases** you give: one per fact, per rule and per statement.

```maude
  eq say(outside(VISITOR)) = called(VISITOR) + " is outside." .
  eq say(inside(VISITOR)) = called(VISITOR) + " is inside." .
  eq say(paid(VISITOR)) = called(VISITOR) + " has paid." .
  eq say(gate(Gate.shut)) = "The gate is shut." .
  eq say(gate(openFor(VISITOR))) = "The gate is open for " + called(VISITOR) + "." .
  eq act('visitor-pays) = "A visitor pays." .
  eq act('visitor-walks-in) = "A visitor walks in." .
  eq claim("gate:G3") = "nobody is inside without having paid." .
endm
```

## 6. The check file

`check.maude` loads the kernel and the model, and says **where a search starts**:

```maude
*** What the check of the gate spec runs: the kernel, the spec, where a search starts.
load ../../../kernel/all.maude
load spec.maude

mod GATE-CHECK is
  including GATE .
  including STORY .

  eq checked = "gate" .
  eq start("two visitors") = outside(Visitor.anna) outside(Visitor.ben) gate(Gate.shut) .
endm
```

## 7. Link, lint, check

Run the three in this order, from the repository root.

```sh
spec-proof links --fix examples/tutorials/my-gate/spec.maude
```

```
gate:G1  examples/tutorials/my-gate/spec.md:7  examples/tutorials/my-gate/spec.maude:24  visitor-pays
gate:G2  examples/tutorials/my-gate/spec.md:8  examples/tutorials/my-gate/spec.maude:28  visitor-walks-in
gate:G3  examples/tutorials/my-gate/spec.md:9  examples/tutorials/my-gate/spec.maude:31
3 statements linked
```

`--fix` replaced each `@L7` with a hash of the statement's words, so **the link survives when lines move**.

```sh
spec-proof lint --load examples/tutorials/my-gate/check.maude kernel/*.maude examples/tutorials/my-gate/*.maude
```

```
13 files, nothing to fix
```

```sh
spec-proof check examples/tutorials/my-gate/check.maude GATE-CHECK
```

```
check of gate
  walked    two visitors: 5 states
rules
  ok        visitor-pays
  ok        visitor-walks-in
holes
  HOLE      gate:G3 (from two visitors)
      visitor-pays > visitor-walks-in
      reaches: outside(Visitor.anna) inside(Visitor.ben) paid(Visitor.anna) gate(Gate.shut)
      | Given:
      |      Anna is outside.
      |      Ben is outside.
      |      The gate is shut.
      | 1. A visitor pays.
      |      Anna has paid.
      |      The gate is open for Anna.
      | 2. A visitor walks in.
      |      Ben is inside.
      |      The gate is shut.
      | Broken: gate:G3, nobody is inside without having paid.
1 to settle
```

## 8. Read the story, then decide

Anna pays, and Ben walks in. Compare each step with the spec's words:

- Step 1 is what G1 says.
- Step 2: G2 says *a visitor walks in through the open gate*. It does *not* say which visitor.

So is the model wrong, or the spec? Here the spec's first statement says the gate "opens for that visitor", and the model lets anybody through. The model says **more than the spec means**. Fix the model: the visitor who walks in is the one the gate is open for.

```maude
  vars VISITOR : Visitor .
```

```maude
  rl [visitor-walks-in] : { outside(VISITOR) gate(openFor(VISITOR)) SOUP } =>
    { inside(VISITOR) gate(Gate.shut) SOUP } .
```

Had the spec truly left it open, the finding would be real, and the fix would be a new sentence in the spec, not a guard in the model.

## 9. Check again

```sh
spec-proof check examples/tutorials/my-gate/check.maude GATE-CHECK
```

```
check of gate
  walked    two visitors: 8 states
rules
  ok        visitor-pays
  ok        visitor-walks-in
holes
  ok        gate:G3
nothing to settle
```

## Next

- [Build on an older spec](/spec-proof/tutorials/build-on-an-older-spec/).
- [Model a screen and a service](/spec-proof/tutorials/model-a-screen-and-a-service/) adds a display and a payment request to this gate.
