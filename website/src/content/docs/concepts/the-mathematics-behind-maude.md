---
title: The mathematics behind Maude
description: A crash course in rewriting logic for programmers and product managers, with three programs to run and a proof that the language can compute anything.
sidebar:
  order: 0
---

The models of spec-proof are written in [Maude](https://maude.cs.illinois.edu/), a programming language built on a branch of mathematical logic called **rewriting logic**. You can use spec-proof without knowing any of it. This page is for the reader who wants to know *why* a finding can be trusted, and it takes about ten minutes.

## The idea

A program in most languages is a list of instructions: do this, then do that. A program in this language is a list of statements about a system, and there are only two kinds of statement.

- An **equation** says that two things are the same. A spreadsheet formula is an equation: the total *is* the sum of the lines.
- A **rule** says that one situation can turn into another. An arrow in a workflow diagram is a rule: an approved request *can* be paid.

Running the program means applying equations and rules to a starting situation. Both are statements of logic, so every step the machine takes is also a step of a proof. That is the whole trick. The question "can this ever happen?" becomes a question the machine answers by trying every step, and the answer is a proof and not an opinion.

## Everything is a term

There are no objects and there is no memory to change. The state of the whole system is written as one expression, called a **term**: a name, applied to other terms.

```maude
balance(100)
next(next(zero))
book(lentTo(anna))
```

A term is a tree. `book(lentTo(anna))` is the name `book` over the name `lentTo` over the name `anna`. Equations and rules work on terms by **matching**: a pattern with variables in it, such as `book(lentTo(MEMBER))`, fits every term of that shape.

## Equations: what is the same

Here is a complete program. It defines whole numbers from nothing but a zero and a "next number", and it defines addition with two equations.

```maude
fmod PEANO is
  sort Number .
  op zero : -> Number [ctor] .
  op next : Number -> Number [ctor] .
  op _plus_ : Number Number -> Number .

  vars LEFT RIGHT : Number .

  eq zero plus RIGHT = RIGHT .
  eq next(LEFT) plus RIGHT = next(LEFT plus RIGHT) .
endfm

reduce next(next(zero)) plus next(next(zero)) .
```

The first equation says that zero plus anything is that thing. The second says that one more on the left is one more on the result. The machine reads each equation from left to right and replaces what matches, until nothing matches any more:

```maude
reduce in PEANO : next(next(zero)) plus next(next(zero)) .
rewrites: 3 in 0ms cpu (0ms real) (~ rewrites/second)
result Number: next(next(next(next(zero))))
```

Two plus two is four, in three replacements. This half of the language is **equational logic**, which is the algebra everybody learned at school: you may always replace a thing by its equal. A set of equations that always ends, and always ends in the same answer whatever order they are applied in, defines a function. That is how the helper operators of a spec-proof model are written.

## Rules: what can happen

An equation changes nothing in the world: two plus two was always four. A **rule** describes change, and it differs from an equation in three ways.

- A rule has a direction. A paid request does not become unpaid because the rule can be read backwards.
- A rule *may* fire, and nothing says it must.
- Several rules can fit the same situation, and the logic does *not* choose between them. Every one of them is a possible next step.

The mathematics of such rules is rewriting logic, introduced by José Meseguer in 1992. Its central idea is short: a proof that situation A leads to situation B is the same thing as a run of the system from A to B.

Here is a bank account as a second complete program. The state is a bag of facts, and there are two rules: a withdrawal that was asked for is approved when the balance covers it, and an approved withdrawal is paid.

```maude
mod ACCOUNT is
  protecting INT .

  sorts Fact State .
  subsort Fact < State .
  op nothing : -> State [ctor] .
  op __ : State State -> State [ctor assoc comm id: nothing] .

  op balance : Int -> Fact [ctor] .
  op asked : Nat -> Fact [ctor] .
  op approved : Nat -> Fact [ctor] .

  vars BALANCE : Int .
  vars AMOUNT : Nat .
  vars REST : State .

  crl [approve] : balance(BALANCE) asked(AMOUNT) => balance(BALANCE) approved(AMOUNT)
    if AMOUNT <= BALANCE .
  rl [pay] : balance(BALANCE) approved(AMOUNT) => balance(BALANCE - AMOUNT) .
endm
```

The line with `assoc comm` carries more weight than it seems to. It declares that facts placed side by side form a bag: the order does not matter, and neither does the grouping. The machine then matches a rule against the bag whatever order the facts are in, so a rule names the two facts it cares about and ignores the rest. This is called **matching modulo** the declared properties, and it is what spec-proof calls a [soup of facts](/spec-proof/concepts/soup-and-facts/).

## Search: every order, not one run

A test runs the program once, in one order. The `search` command asks a different question: starting here, is there *any* order of steps that reaches a state of this shape? The account starts with 100 and two withdrawals, of 80 and of 70, and the shape asked for is a balance below zero.

```maude
search balance(100) asked(80) asked(70) =>* balance(BALANCE) REST such that BALANCE < 0 .
```

```maude
Solution 1 (state 8)
states: 9  rewrites: 29 in 0ms cpu (0ms real) (~ rewrites/second)
REST --> nothing
BALANCE --> -50

No more solutions.
states: 9  rewrites: 31 in 0ms cpu (0ms real) (~ rewrites/second)
```

The account can go to **50 below zero**, although the rule only approves a withdrawal the balance covers. The machine also gives the steps that lead there:

```maude
show path 8 .

state 0, State: balance(100) asked(70) asked(80)
===[ crl [approve] : balance(BALANCE) asked(AMOUNT) => balance(BALANCE) approved(AMOUNT) if AMOUNT <= BALANCE = true . ]===>
state 1, State: balance(100) asked(80) approved(70)
===[ crl [approve] : balance(BALANCE) asked(AMOUNT) => balance(BALANCE) approved(AMOUNT) if AMOUNT <= BALANCE = true . ]===>
state 3, State: balance(100) approved(70) approved(80)
===[ rl [pay] : balance(BALANCE) approved(AMOUNT) => balance(BALANCE - AMOUNT) . ]===>
state 6, State: balance(30) approved(80)
===[ rl [pay] : balance(BALANCE) approved(AMOUNT) => balance(BALANCE - AMOUNT) . ]===>
state 8, Fact: balance(-50)
```

Both withdrawals were approved against the same 100, and then both were paid. A test that approves and pays one withdrawal after the other never sees this. The search sees it because it tried every order, and there were only **9 states** to try.

This is what `spec-proof check` does. The shape it searches for is a state in which a statement of a spec is false, and the path it gets back is what `spec-proof story` tells in plain words. See [phrases and stories](/spec-proof/concepts/phrases-and-stories/).

## Why the language can compute anything

A language is **Turing complete** when it can compute everything that any computer can compute. The measure is the Turing machine, the simplest device known to have that power. It has four parts:

- a tape of cells, each holding one symbol, as long as it needs to be,
- a head that stands on one cell,
- a control state, one of finitely many,
- a table that says, for the control state and the symbol under the head, which symbol to write, which way to move, and which control state comes next.

**Claim.** Every Turing machine can be written as a module in which one step of the machine is one application of a rule.

**Proof.** The proof is a translation in three steps.

1. *A moment of the machine becomes a term.* Everything about the machine at one moment is the tape to the left of the head, the control state, the symbol under the head, and the tape to the right. Write that as `< LEFT | CONTROL | SYMBOL | RIGHT >`, where the two tapes are lists of symbols. A list is finite, and the tape must never run out, so two equations add a blank cell whenever the head reaches an end.

2. *A row of the table becomes a rule.* A row reads "in control state `q`, over the symbol `a`: write `b`, move, and go to `r`". A row that moves left and a row that moves right become:

   ```maude
   rl < LEFT BESIDE | q | a | RIGHT > => < LEFT | r | BESIDE | b RIGHT > .
   rl < LEFT | q | a | BESIDE RIGHT > => < LEFT b | r | BESIDE | RIGHT > .
   ```

   In the first rule the head steps onto `BESIDE`, the cell on its left, and leaves `b` behind on its right. The second rule is the mirror image.

3. *A run of the machine is a run of the module.* The table is finite, so the module has finitely many rules. In any moment at most one row of the table fits, so at most one rule fits, and it produces exactly the moment the machine would be in next. When no row fits, the machine has halted and no rule fits either. So the module goes through the same moments as the machine, step for step, and it stops with the same tape if and only if the machine stops.

Whatever a Turing machine can compute, a module can therefore compute too. ∎

The other direction needs no proof: the interpreter of the language is itself a program on an ordinary computer, so it computes nothing a Turing machine cannot. The two are exactly as powerful.

### The proof, run

Here is the translation carried out for a machine of three rows that adds one to a binary number. The head starts on the last digit. A 1 becomes 0 and the carry moves left, and the first 0 or blank becomes 1.

```maude
mod TURING is
  sorts Symbol Tape Control Machine .
  subsort Symbol < Tape .
  ops 0 1 blank : -> Symbol [ctor] .
  op empty : -> Tape [ctor] .
  op __ : Tape Tape -> Tape [ctor assoc id: empty] .
  ops carry done : -> Control [ctor] .
  op <_|_|_|_> : Tape Control Symbol Tape -> Machine [ctor] .

  vars LEFT RIGHT : Tape .
  vars CONTROL : Control .
  vars SYMBOL BESIDE : Symbol .

  eq < empty | CONTROL | SYMBOL | RIGHT > = < blank | CONTROL | SYMBOL | RIGHT > .
  eq < LEFT | CONTROL | SYMBOL | empty > = < LEFT | CONTROL | SYMBOL | blank > .

  rl [carry-over-1] : < LEFT BESIDE | carry | 1 | RIGHT > => < LEFT | carry | BESIDE | 0 RIGHT > .
  rl [carry-into-0] : < LEFT | carry | 0 | RIGHT > => < LEFT | done | 1 | RIGHT > .
  rl [carry-into-blank] : < LEFT | carry | blank | RIGHT > => < LEFT | done | 1 | RIGHT > .
endm

rewrite < 1 0 1 | carry | 1 | empty > .
rewrite < 1 1 | carry | 1 | empty > .
```

```maude
rewrite in TURING : < 1 0 1 | carry | 1 | empty > .
rewrites: 4 in 0ms cpu (0ms real) (~ rewrites/second)
result Machine: < 1 | done | 1 | 0 0 blank >
==========================================
rewrite in TURING : < 1 1 | carry | 1 | empty > .
rewrites: 7 in 0ms cpu (0ms real) (~ rewrites/second)
result Machine: < blank | done | 1 | 0 0 0 blank >
```

Read across the bars, the first tape is `1 1 0 0`: 1011 plus one is 1100, or eleven plus one is twelve. The second is `1 0 0 0`: seven plus one is eight.

## What that power costs

Turing completeness is not only good news. Alan Turing proved in 1936 that no program can decide, for every program, whether it will ever stop. A language that can compute everything can also run forever, and nothing can tell the two cases apart in general.

For a search this means that **no tool can promise an answer for every model**. A model whose world can grow without end, such as a counter that counts up forever, has infinitely many states, and a search through them never finishes.

spec-proof answers this in the way a model is built, not in the tool:

- A model describes a *small* world: two members and one book, not a million of each. Two of a kind are enough to show a conflict between two.
- Every counter has a top, written with `upTo`, and the clock stops at a `horizon`. See [soup and facts](/spec-proof/concepts/soup-and-facts/).
- A fact that is added twice collapses into one.

A world built this way has finitely many states. The search then visits *every* one of them and ends, and "nothing is left untried" is literally true. For a model that grows without bound by mistake, the setting `SPEC_PROOF_MAUDE_TIMEOUT_MS` stops the run and says so.

One limit remains, and it is not a mathematical one. The proof is about the *model*. It says nothing about a sentence of the spec that the model states wrongly or leaves out. Keeping the two together is the job of `spec-proof links`, described under [drift](/spec-proof/concepts/drift/).

## The words on this page

| Word | Meaning |
|---|---|
| **Term** | An expression: a name applied to other terms. The state of a system is one term. |
| **Equation** | A statement that two terms are the same. Applied left to right, it computes. |
| **Rule** | A statement that a state of one shape can become a state of another. |
| **Matching modulo** | Fitting a pattern to a term while ignoring order and grouping where the program says they do not matter. |
| **Equational logic** | The mathematics of equations: replace equals by equals. |
| **Rewriting logic** | The mathematics of rules: a proof that A leads to B is a run from A to B. |
| **Search** | Trying every order of rules from a start, looking for a state of a given shape. |
| **Turing complete** | Able to compute everything any computer can. |

## Read further

- The [Maude manual](https://github.com/maude-lang/maude-lang.github.io/releases/download/maude/Maude3.5.1-manual.pdf), version 3.5.1, is the reference for the language.
- José Meseguer, [Conditional rewriting logic as a unified model of concurrency](https://doi.org/10.1016/0304-3975%2892%2990182-F), 1992, is the paper that introduced rewriting logic.
- José Meseguer, [Twenty years of rewriting logic](https://doi.org/10.1016/j.jlap.2012.06.003), 2012, surveys the logic and what it has been used for.
- Nachum Dershowitz and Jean-Pierre Jouannaud, [Rewrite Systems](https://www.cs.tau.ac.il/~nachum/papers/survey-draft.pdf), 1990, is the classic survey. It states the result proved above in one sentence: "rewrite systems have the full power of Turing machines".
- [Maude syntax in ten minutes](/spec-proof/concepts/maude-syntax/) on this site shows how to write what this page describes.
- [Where this kind of checking is used](/spec-proof/start/where-this-is-used/) lists real projects and what they found.
