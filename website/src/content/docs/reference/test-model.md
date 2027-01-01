---
title: testModel
description: The arguments of testModel, how a function gets its arguments, how values of the model look in JavaScript, and every message a test can print.
sidebar:
  order: 9
---

`testModel` turns every step a model allows into a test of your own functions, and every call the model forbids into a test that the code refuses it. It is imported from `@re-cinq/spec-proof/vitest` and runs in [Vitest](https://vitest.dev/) 3 or later. The tutorial [test your code against the model](/spec-proof/tutorials/test-your-code-against-the-model/) builds one from an empty file.

```ts
import { testModel } from "@re-cinq/spec-proof/vitest";

testModel(model, table, readState);
```

## The three arguments

| Argument | What it is |
|---|---|
| `model` | `{ checkFile, module, requests, leftOut }`. `checkFile` is the check file of the model, as a path from the working directory or as a `URL`, for example `new URL("../specs/check.maude", import.meta.url)`. `module` is the name of the check module. `requests` is optional: the names of the facts that stand for somebody asking, see [requests](#requests). `leftOut` is optional: what the tests do not compare, each with its reason, see [what is left out](#what-is-left-out). |
| `table` | An object from names of the model to functions of your project. A key is the label of a rule, the name of an operator that has equations, or `start`. |
| `readState` | A function without arguments that returns what your system holds now. It is needed when the table has rules, and it may be left out when the table has only operators. |

The functions and the reader may return a promise.

The check module must include the kernel's `STORY` module. The steps are computed with Maude's meta level, which `STORY` brings in.

## How a function gets its arguments

| Entry | Arguments |
|---|---|
| a rule | Each variable of the rule goes to **the parameter of the same name**. Upper and lower case are ignored, and so are `_` and `-`. A variable that stands for the rest of the state is not offered. A primed variable reads as the word `Prime`, so `MEMBER'` goes to a parameter called `memberPrime`. |
| `start` | Each fact name of the start state goes to the parameter of the same name, singular or plural. The value is always the list of entries of that fact. |
| an operator | The arguments are passed **by position**, in the order of the operator's declaration. |

A function may take fewer parameters than the rule has variables, since a rule can bind a value the code does not need. A parameter that matches nothing is a mistake and is reported.

Parameter names are read from the source text of the function. A parameter that is destructured, has a default value, or is a rest parameter cannot be matched by name, and the message asks for a one-line arrow around the function.

Every function receives its own copy of each argument, so a function that changes an argument cannot change what the model expects.

## How values of the model look in JavaScript

| In the model | In JavaScript |
|---|---|
| a constant, `Member.anna` or `Shelf.onShelf` | `"anna"`, `"onShelf"` |
| a number, a string, a boolean | the same |
| a nested term, `lentTo(Member.anna)` | `{ lentTo: "anna" }` |
| a state, `member(anna) member(ben) book(lentTo(anna))` | `{ member: ["anna", "ben"], book: [{ lentTo: "anna" }] }` |

A state is an object keyed by fact name, and every fact holds a list, because a fact can occur several times. Lists are compared as bags, so the order of entries does not matter. The order inside a nested term does matter, so `{ pair: ["anna", "ben"] }` differs from `{ pair: ["ben", "anna"] }`.

The facts the reader returns right after `start` are the facts a test compares. A fact that the reader returned at the start and leaves out later is compared as an empty list. A fact the reader never returns is not compared, and the run fails until [`leftOut`](#what-is-left-out) says why.

A model may declare a fact that no state it reaches holds, because it stands for what must never happen, such as `passedOver` for a member who reserved the book and did not get it. The reader may return such a fact too. The model then expects an empty list after every step, so a test fails when the code gets there.

## Which tests exist

- **For rules,** each step in Maude's search graph of the model is one test. The test reaches the step by the shortest path from the start, or by another path when that one needs a rule without a function, and it is named after the calls on that path.
- **For operators,** there is one test for each input the model can list: every reachable state for an argument that is a state, and every constant for an argument of another sort. The returned value is compared with what Maude reduces the application to. In a state that an operator returns, an empty list equals a fact that is left out. A result that is not a state is compared in order.
- **A step can be reached with different values.** When a rule fires on one state with several sets of values, each set is one test, even when all of them lead to the same state.
- **For calls the model forbids,** there is one test for each call that is no step from a reachable state. The candidates are every rule with every combination of the values its variables take anywhere in the model, and of the constants the model declares for the sort of each variable, so a value no step ever uses is tried too. Only the variables your function takes are combined and named, so `reserveBook(member)` is tried as `member-reserves(ben)` although the rule also binds `OTHER`. The test replays the shortest path to the state, reads the state, makes the call, and reads the state again: it passes when the two reads are equal. The first read is copied, so a function that changes a list the reader handed out is caught, and every fact seen before or after the call is compared. The function may throw or return, and an error it throws is not reported. A call is left out when another rule with the same function reference in the table allows the same arguments in that state. A state that is reached only through a rule without an entry has no such tests. These tests are named `refuses <call> after <path>`, or `refuses <call> in the start state`.
- **A step the reader cannot see** is skipped. When the reader returns none of the facts a step changes, the comparison would pass whatever the code did, so the test is skipped with a message that names those facts.
- **A rule that fires and has no entry** fails, unless [`leftOut`](#what-is-left-out) gives the reason. The steps of other rules that no path without it reaches are counted in one skipped test for each of those rules. This holds as soon as the table has `start`, a rule, or a reader.
- **One more test** checks the reader in every start of the model. It fails when the reader leaves out a fact nobody explained.
- **A placeholder** from a generated file, `notWrittenYet()`, makes the tests that reach it skipped. With `SPEC_PROOF_REQUIRED=1` they fail.

## Requests

Some facts of a model stand for somebody asking: a page was asked for, a button was pressed, a job was due. A rule that waits for such a fact is forbidden in every state without it, and there the model says nothing about your code: nobody made the call. Tried as a forbidden call, it tests only that your test function ignores a call nobody made.

Name those facts in `requests`:

```ts
testModel({ checkFile: "specs/kitchen/check.maude", module: "KITCHEN-CHECK", requests: ["ordered"] }, table, readKitchen);
```

A forbidden call is then tried only in the states that hold every request the rule waits for, with the values of the call. `dish-served(soup)` is tried where `ordered(soup)` holds and the model still forbids the step, and is not tried where nobody ordered soup. The calls left out are counted in one skipped test per rule:

```text
12 calls of dish-served are not tried: nothing asked for them (ordered)
```

A request is recognised in the left-hand side of a rule when its arguments are variables or constants. A request that holds a nested term, `ordered(for(TABLE))`, is not recognised, and its calls are tried as before.

## What is left out

A test that disagrees with the model can be made green by comparing less. So these have to be named, with the reason: a fact the reader does not return, a rule that fires and has no function, and the forbidden calls of a rule that the code lets through.

```ts
testModel(
  {
    checkFile: "specs/library/check.maude",
    module: "LIBRARY-CHECK",
    leftOut: {
      facts: { refused: "the library keeps no list of the people it turned away" },
      rules: { "member-moves": "the address book is another program" },
      forbiddenCalls: { "member-returns": "the desk takes back any book, also one it never lent" },
    },
  },
  table,
  readLibrary,
);
```

| Key | What it leaves out |
|---|---|
| `facts` | a fact of the model that the reader does not return |
| `rules` | a rule that has no function in the table. A rule that never fires here may be named too, for [`spec-proof replayed`](/spec-proof/reference/replayed/) |
| `forbiddenCalls` | the calls of one rule that the model forbids. They are still made, until one of them changes the state |

Each entry is one skipped test that shows its reason. An entry fails when its reason is empty, when it names nothing in the model, or when nothing is left out any more. For `forbiddenCalls` that is also when the code refuses every one of the calls. An operator that is missing from a table needs no reason, and neither does a rule that never fires here. A rule that has a function and is reached only through a left-out rule is not replayed, and only a skipped test says so. [`spec-proof replayed`](/spec-proof/reference/replayed/) finds both over all your tests.

A reader has to return at least one fact of the model, whatever `leftOut` says: a test that compares nothing tests nothing.

**"The model and the code disagree" is no reason.** One of the two is wrong: correct it. Good reasons say that the code does not hold the fact, or that another program does the step.

Three workarounds cannot be seen from here, so look for them in review:

- a reader or a function that changes a value on its way, such as one that numbers entries again or sets a clock of its own;
- a function that does nothing for some values;
- a start chosen so that the disagreement never comes up.

`spec-proof mutants` switches these checks off while it runs your tests. Otherwise a change to the model would count as noticed when only this list noticed it.

## Without Maude

When Maude does not start, the file holds one skipped test named `skipped, Maude not found (set MAUDE)`. With `SPEC_PROOF_REQUIRED=1` in the environment the file fails in place of skipping.

## Messages

A mistake in the table is reported once, as a failing test named after the entry, before any step runs. Each message says what was found, what the model offers, and what to change.

### The table

A parameter matches no variable of the rule:

```text
reserveBook has a parameter "who".
The rule "member-reserves" offers these values: MEMBER ("ben"), OTHER ("anna").
Rename the parameter to member or other, or wrap the function: (member) => reserveBook(member).
```

A parameter of the `start` function matches no fact:

```text
openLibrary has a parameter "people".
The start state of the model has these facts: member (["anna", "ben"]), book (["onShelf"]).
Rename the parameter to members or book, or wrap the function: (members) => openLibrary(members).
```

The parameters cannot be read:

```text
The parameters of borrowBook cannot be matched by name, because the first one is destructured.
The rule "member-borrows" offers these values: MEMBER.
Wrap the function: (member) => borrowBook({ member }).
```

A function for an operator takes the wrong number of arguments:

```text
lend takes 1 argument.
The operator "lend" of the model takes 2: a Member and a state.
Give a function of 2 arguments, in that order.
```

A key is no name of the model:

```text
"member-borows" is not a rule or an operator of the model LIBRARY-SETTLED-CHECK.
The nearest name is "member-borrows". Run "spec-proof steps" to list all of them.
```

A key names a rule that no step uses:

```text
"member-waits" is a rule of the model LIBRARY-SETTLED-CHECK, and it never fires from a start.
No step of the model uses it, so nothing can be tested for it.
Remove the entry "member-waits" from the table, or change the model so that the rule can fire.
```

The table has rules and no `start`:

```text
The table tests the rules of the model and has no "start" function.
The start state of the model has these facts: member, book.
Add start: a function that puts your system into that state.
```

The table has rules and no reader was given:

```text
The table tests the rules of the model, and no function to read the state was given.
The model keeps these facts: member, book, reserved, refused.
Give a third argument to testModel: a function that returns the facts your system holds, each as a list.
```

An entry is not a function:

```text
The entry "member-borrows" is undefined, and a function is needed.
Check the import of the function you meant to put there.
```

The model can list no input for an operator:

```text
The model can list no inputs for the operator "priceOf", which takes a Book.
Inputs come from the states the model reaches and from the constants of each sort.
Leave this operator out of the table, or give the missing sort a constant in the model.
```

A parameter fits more than one name of the model:

```text
reserveFor has a parameter "memberid", which fits more than one name of the model.
The model offers memberID and memberId, which read the same without case, "_" and "-".
Wrap the function so that it names one exactly, (memberID) => reserveFor(memberID), or rename one of them in the model.
```

A name in `requests` is no fact of the model. The failing test is named `request <name>`:

```text
"orderd" is given as a request and is no fact of the model.
The facts of the model are: ordered, served.
```

A rule that fires has no function:

```text
The rule "member-reserves" fires in the model LIBRARY-SETTLED-CHECK, and the table has no function for it.
Give a function that does this step, or say why there is none: leftOut: { rules: { "member-reserves": "<why>" } }.
```

### What is left out, and wrongly

Each of these is a failing test named after the entry, such as `leftOut.facts.refusd`. A left-out fact that the reader does return, and a fact it returns after some starts and not after others, fail the test `facts the code does not read`. One that the reader returns only after some step fails that step.

```text
"refusd" is left out in leftOut.facts and is no fact of the model.
The nearest name is "refused".
```

```text
leftOut.facts.refused gives no reason.
Say why the code cannot be compared here; a model and a code that disagree are no reason: one of them is wrong.
```

```text
readLibrary returns refused, which leftOut.facts says it leaves out.
Remove refused from leftOut.facts.
```

The reader returns a fact after some starts and not after others, whether the fact is left out or not:

```text
readLibrary returns reserved after some starts and not after others.
Return it after every start, as an empty list when there is none, or after no start and name it in leftOut.facts.
```

```text
The table has a function for "member-reserves", and leftOut.rules says it is left out.
Remove one of the two.
```

```text
The model forbids no call of "door-opens" that this table could try, so there is nothing to leave out.
Remove "door-opens" from leftOut.forbiddenCalls.
```

The code refuses every forbidden call that `leftOut` says it lets through:

```text
The code refuses every call of "door-opens" that the model forbids, so the two agree and there is nothing to leave out.
Remove "door-opens" from leftOut.forbiddenCalls.
```

The table holds operators only, so there is nothing to leave out:

```text
leftOut.rules.member-borrows leaves nothing out, since this table tests no rule.
Remove it.
```

The option of versions up to 0.4 that left out every forbidden call at once is refused:

```text
forbiddenSteps: false is no longer read.
Name each rule whose forbidden calls the code lets through, with the reason: leftOut: { forbiddenCalls: { "<rule>": "<why>" } }.
```

### The reader

The reader returns a name that is no fact of the model:

```text
readLibrary returned "books".
The facts of the model are: member, book, reserved, refused.
Rename the key to book.
```

The reader returns something that is not a list:

```text
readLibrary returned book: "onShelf", and a list is needed, since a fact can occur several times.
Return book: ["onShelf"].
```

The reader leaves facts of the model out:

```text
readLibrary does not return: refused.
The facts of the model are: member, book, reserved, refused.
Return refused from readLibrary, as a list, so that every step compares it.
Or say why the code does not hold it: leftOut: { facts: { refused: "<why>" } }.
```

The reader returns none of the facts a step changes. The test is skipped:

```text
readLibrary returns none of the facts this step changes: reserved.
The step would pass whatever the code did. Return it from readLibrary, as a list, so that this step is compared.
```

The reader returns no fact of the model:

```text
readNothing returns none of the facts of the model, so nothing would be compared.
The facts of the model are: member, book.
Return member and book from readNothing, each as a list.
```

### A step

The state after a step differs from the model. Only the facts that differ are shown:

```text
after returnBook("anna"), in step 3 of 3: member-borrows(anna), member-reserves(ben, anna), member-returns(anna)

  book
    the model expects   [{ heldFor: "ben" }]
    the code has        ["onShelf"]

  member, reserved and refused are the same on both sides.
  The model's rule for this step is "member-returns", in examples/library/lending/spec.maude, line 30.
```

The `start` function does not leave the start state of the model:

```text
after openLibrary(["anna", "ben"]) the code must be in the start state of the model

  member
    the model starts with   ["anna", "ben"]
    the code has            []

  book is the same on both sides.
  Change the start function so that it leaves exactly the state of the model.
```

A function throws. The original error is attached as the `cause`, with its own stack:

```text
returnBook("anna") threw in step 3 of 3: member-borrows(anna), member-reserves(ben, anna), member-returns(anna).
The model allows this step, so the code must not refuse it.
```

A function changes the state where the model forbids the call:

```text
borrowBook("ben") changed the state where the model forbids it, after: member-borrows(anna)

  book
    before the call   [{ lentTo: "anna" }]
    the code has      [{ lentTo: "ben" }]

  member, reserved and refused are the same on both sides.
  The model has no step member-borrows(ben) from this state, so the code must refuse the call and leave the state as it was.
```

A function for an operator returns another value:

```text
anyReserved({ member: ["anna", "ben"], book: ["onShelf"] }) returned another value than the model reduces it to

    the model expects   false
    the code returned   true

  Make the function return what the model expects.
```

### The model and Maude

The model does not load. The warnings of Maude stand between the two lines:

```text
The model LIBRARY-SETTLED-CHECK did not load.
Run "spec-proof lint --load" on it first.
```

Maude is required and did not start:

```text
spec-proof is required here and Maude did not start (maude).
SPEC_PROOF_REQUIRED=1 turns the skipped tests into this failure.
Set MAUDE to the Maude binary.
```

## Two limits

The forbidden calls use the values some step of the model uses and the constants declared for the exact sort of a variable. A value the model does not declare, such as a member it does not have, is not tried, and neither is a nested term no step builds. A rule that never fires has no forbidden calls.

To find every set of values, the library asks Maude for each way a rule can fire on a state. A rule with two variables that each stand for a part of the state can fire in very many ways. Past 1024 ways on one state the run stops and names the rule.

## The commands that go with it

[`spec-proof steps`](/spec-proof/reference/cli/) lists the rules, operators, facts and steps of a model, and what no step reaches: the rules that never fire and the declared values no step gives a variable. [`spec-proof test-file`](/spec-proof/reference/cli/) writes the boilerplate test file. [`spec-proof mutants`](/spec-proof/reference/mutants/) shows which parts of the model the tests do not depend on. [`spec-proof replayed`](/spec-proof/reference/replayed/) lists the rules no test replays, over all your tests.
