---
title: Promise what happens in the end
description: Write a statement about what must happen eventually, and see a loop break it.
sidebar:
  order: 6
---

You will give the gate a **promise**, break it with a rule that can repeat forever, and settle it. The finished files are in `examples/tutorials/gate/`. You need the gate from [model a screen and a service](/spec-proof/tutorials/model-a-screen-and-a-service/).

## 1. A statement about the end

`holds` is about *single* states: in no state is somebody inside without having paid. Some statements are about what happens later:

```md
- A visitor who paid is inside in the end.
```

No single state breaks this. **A path breaks it**: one where the visitor has paid and never gets inside.

## 2. Write the promise

Swap `protecting PHRASES` for `including PROMISE` at the top of `GATE`, and add:

```maude
  *** @stmt G7 @L13 a visitor who paid is inside in the end
  eq promise("gate:G7") = [] (there(paid(Visitor.anna)) -> <> there(inside(Visitor.anna))) .
```

```maude
  eq claim("gate:G7") = "a visitor who paid is inside in the end." .
```

Read the formula from the outside in:

| Written | Read as |
|---|---|
| `[] x` | always x |
| `<> x` | at some later point x |
| `x -> y` | if x then y |
| `there(fact)` | that fact is in the state |
| `kept("gate:G3")` | that statement holds in the state |

So: always, if Anna has paid, then at some later point Anna is inside.

```sh
spec-proof links --fix examples/tutorials/my-gate/spec.maude
spec-proof check examples/tutorials/my-gate/check.maude GATE-CHECK
```

```
promises
  ok        gate:G7
nothing to settle
```

## 3. Break it

Add a statement that sounds harmless:

```md
- An open gate that nobody walks through shuts again.
```

```maude
  *** @stmt G8 @L14 an open gate that nobody walks through shuts again
  rl [gate-shuts-again] : { gate(openFor(VISITOR)) SOUP } => { gate(Gate.shut) SOUP } .
  eq paid(VISITOR) paid(VISITOR) = paid(VISITOR) .
```

```maude
  eq act('gate-shuts-again) = "The gate shuts again." .
```

The second line makes paying twice leave one `paid` fact, so the world stays finite. Check:

```
check of gate
  walked    two visitors: 15 states
rules
  ok        gate-shuts-again
  ok        visitor-pays
  ok        visitor-walks-in
holes
  ok        gate:G3
promises
  HOLE      gate:G7 (from two visitors)
      visitor-pays > gate-shuts-again > visitor-pays > visitor-walks-in > visitor-pays > gate-shuts-again
      reaches: outside(Visitor.anna) inside(Visitor.ben) paid(Visitor.anna) paid(Visitor.ben) gate(openFor(Visitor.anna))
1 to settle
```

Under a broken promise the report gives a path that **ends in a loop**: Anna pays, the gate shuts again, and that can go on forever. Anna has paid and is never inside.

## 4. Is it real?

The checker assumes **nothing about fairness**. If *any* rule can repeat forever, there is a path where the promised thing never happens. So ask what the spec's words allow:

- **The spec bounds the loop** ("shuts again once", "at most twice"). Then the model is missing the bound. Add a bookkeeping fact that counts, and the promise holds.
- **The spec does not bound it.** Then the finding is real as far as the words go. Here it is: a visitor who paid and was too slow has to pay again, and nothing says how often.

A *person* has to decide which it is. For this tutorial the decision is that the gate waits: remove G8 from the spec and the model.

```
check of gate
  walked    two visitors: 8 states
rules
  ok        visitor-pays
  ok        visitor-walks-in
holes
  ok        gate:G3
promises
  ok        gate:G7
nothing to settle
```

## More shapes

| The spec says | The formula |
|---|---|
| in the end X, and it stays | `<> [] x` |
| whenever X, later Y | `[] (x -> <> y)` |
| X until Y | `x U y` |
| both, either, not | `x /\ y`, `x \/ y`, `~ x` |

A state where nothing more can happen **counts as lasting forever**. So `<> [] there(inside(Visitor.anna))` holds on a path that ends with Anna inside.

When the fact carries something that varies, such as a count, declare your own proposition and say when it holds:

```maude
  op settled : Job -> Prop [ctor] .
  eq { SOUP } |= settled(JOB) = isSettled(JOB, SOUP) .
```

## Next

- [Link a model to its spec](/spec-proof/tutorials/link-a-model-to-its-spec/).
- The concept page on [promises](/spec-proof/concepts/promises/).
