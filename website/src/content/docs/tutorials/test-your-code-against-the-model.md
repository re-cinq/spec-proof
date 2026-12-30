---
title: Test your code against the model
description: Give a table from the names of the model to your own functions, and every step the model allows becomes a test in your test runner.
sidebar:
  order: 9
---

You will have a test file that runs in [Vitest](https://vitest.dev/) and tests your own functions against every step your model allows. You need a model with its check file, such as `examples/tutorials/library-settled/`, a Node project that uses Vitest 3 or later, and [Maude](https://maude.cs.illinois.edu/).

The model already knows every state the library may reach and what every step must do. Until now nothing tied that knowledge to the code. `testModel` does: you say which function of your project stands for which rule of the model, and the library calls your functions in the order the model allows and compares what your system holds with what the model expects.

## 1. Install it as a dev dependency

```sh
npm install --save-dev @re-cinq/spec-proof
```

The tests call Maude while they run, so nothing is generated ahead of time and nothing can go stale. Set `MAUDE` to the binary if it is not on your `PATH`.

## 2. See what the model offers

`spec-proof steps` lists the names a table may use, and every step the tests will replay:

```sh
spec-proof steps examples/tutorials/library-settled/check.maude LIBRARY-SETTLED-CHECK
```

```text
rules
  member-borrows             MEMBER
  member-returns             MEMBER
  member-reserves            MEMBER, OTHER
  member-cancels             MEMBER
  holder-collects            MEMBER
  member-asks-for-held-book  MEMBER, OTHER
operators
  called                     Member -> String
  lend                       Member, Soup -> Soup
  ...
facts
  member, book, reserved, refused
steps (60)
  member-borrows             member-borrows(anna)
  member-borrows             member-borrows(ben)
  member-returns             member-borrows(anna), member-returns(anna)
  member-reserves            member-borrows(anna), member-reserves(ben, anna)
  ...
```

A **rule** is a labelled step of the model, such as `rl [member-borrows]`, and the names after it are its variables. A **fact** is one kind of thing the state holds. A **step** is written as the calls that lead to it from the start, by the shortest way.

## 3. Let the command write the test file

```sh
spec-proof test-file examples/tutorials/library-settled/check.maude LIBRARY-SETTLED-CHECK \
  --out examples/tutorials/library-settled/library.acceptance.test.ts
```

The file has an entry for every rule, with a parameter for each variable of that rule, so you look up nothing by hand:

```ts
import { notWrittenYet, testModel } from "@re-cinq/spec-proof/vitest";

testModel(
  { checkFile: new URL("check.maude", import.meta.url), module: "LIBRARY-SETTLED-CHECK" },
  {
    start: (members: string[], books: string[]) => notWrittenYet(),
    "member-borrows": (member: string) => notWrittenYet(),
    "member-returns": (member: string) => notWrittenYet(),
    "member-reserves": (member: string, other: string) => notWrittenYet(),
    "member-cancels": (member: string) => notWrittenYet(),
    "holder-collects": (member: string) => notWrittenYet(),
    "member-asks-for-held-book": (member: string, other: string) => notWrittenYet(),
  },
  () => ({
    member: notWrittenYet(),
    book: notWrittenYet(),
    reserved: notWrittenYet(),
    refused: notWrittenYet(),
  }),
);
```

A second `testModel` call for the operators of the model follows it in the file. You may delete that call when your code has no pure functions that match them.

Run your tests now. Every step is reported as **skipped**, with the note that its function is still the generated placeholder, and nothing fails. The file shows what is left to do.

The command refuses to overwrite a file that exists. Without `--out` it prints the file, which is how you copy the line for a rule the model gained later.

## 4. Fill in the three things

**The table** maps a name of the model to a function of your project. The library example has one function for each rule:

```ts
export const borrowBook = (member: string): void => {
  book = { lentTo: member };
};
```

A rule of the model has variables, and Maude knows what each one stood for in a step. In the step where anna borrows, `MEMBER` is `anna`. The library passes each value to **the parameter of the same name**, and it ignores upper and lower case. `borrowBook` has a parameter called `member`, so it receives `"anna"`, and the entry can be the bare reference:

```ts
"member-borrows": borrowBook,
```

When your function uses other names, or is a method of an object, keep the arrow and call your code inside it:

```ts
"member-borrows": (member) => library.lendTo(member),
```

**The `start` entry** is the function that puts your system into the start state of the model. Its parameters are matched to the **fact names** of that state, singular or plural. The start of the library holds `member(anna) member(ben)`, so a parameter called `members` receives `["anna", "ben"]`, and the test file never repeats those names:

```ts
export const openLibrary = (members: string[]): void => { ... };
```

**The reader** is the third argument. It takes no arguments and returns what your system holds now, as one list for each fact name:

```ts
export const readLibrary = () => ({ member: enrolled, book: [book], reserved: reservedBy, refused: turnedAway });
```

The library needs the reader because a test must compare something. After it calls your functions, it asks the reader what the system holds, and compares the answer with the state of the model.

The finished file is short:

```ts
import { testModel } from "@re-cinq/spec-proof/vitest";
import {
  askForHeldBook, borrowBook, cancelReservation, collectBook, openLibrary, readLibrary, reserveBook, returnBook,
} from "./library.js";

testModel(
  { checkFile: new URL("check.maude", import.meta.url), module: "LIBRARY-SETTLED-CHECK" },
  {
    start: openLibrary,
    "member-borrows": borrowBook,
    "member-reserves": reserveBook,
    "member-returns": returnBook,
    "member-cancels": cancelReservation,
    "holder-collects": collectBook,
    "member-asks-for-held-book": askForHeldBook,
  },
  readLibrary,
);
```

## 5. What one test does

The model says that after anna borrows, ben reserves and anna returns, the book is held for ben. The test for that step is named `member-borrows(anna), member-reserves(ben, anna), member-returns(anna)`, and this is what happens in it:

| # | What the library does |
|---|---|
| 1 | It calls `openLibrary(["anna", "ben"])`, because the start of the model has two `member` facts and the parameter is called `members`. |
| 2 | It calls `readLibrary()` and checks that the answer equals the start state of the model. |
| 3 | It calls `borrowBook("anna")`, because the path begins with `member-borrows` and `MEMBER` is `anna`. |
| 4 | It calls `reserveBook("ben")`. The rule also offers `OTHER`, and the function does not ask for it. |
| 5 | It calls `returnBook("anna")`. |
| 6 | It calls `readLibrary()` and compares the answer with the state the model expects, where `book` is `[{ heldFor: "ben" }]`. |

The model allows 60 steps from this start, so the run has 61 tests: one for each step, and one that checks the reader returns every fact of the model.

```text
 Test Files  1 passed (1)
      Tests  61 passed (61)
```

## 6. When the code disagrees

Suppose `returnBook` puts the book back on the shelf even when somebody reserved it. The test for that step fails, and the message shows only the facts that differ:

```text
Error: after returnBook("anna"), in step 3 of 3: member-borrows(anna), member-reserves(ben, anna), member-returns(anna)

  book
    the model expects   [{ heldFor: "ben" }]
    the code has        ["onShelf"]

  member, reserved and refused are the same on both sides.
  The model's rule for this step is "member-returns", in examples/library/lending/spec.maude, line 30.
```

A mistake in the table is reported once, as one failing test named after the entry, before any step runs. Each message says what was found, what the model offers, and what to change:

```text
reserveBook has a parameter "who".
The rule "member-reserves" offers these values: MEMBER ("ben"), OTHER ("anna").
Rename the parameter to member or other, or wrap the function: (member) => reserveBook(member).
```

The reference page lists [every message](/spec-proof/reference/test-model/#messages).

## 7. One rule at a time

A rule of the model that has no entry in the table is reported as a **todo**, and so is every step whose path needs that rule. You can start with `start`, the reader and one rule, and add the others as the code grows. A key that is no name of the model fails and suggests the nearest name, so a rule that was renamed in the model cannot silently lose its tests.

## 8. Against a real server

The functions and the reader may be `async`. A service that is tested through its HTTP interface gives the same shape. This sketch uses `server.inject` of [Hapi](https://hapi.dev/):

```ts
const registerCluster = (cluster: string) =>
  server().inject({ method: "POST", url: "/clusters", payload: { id: cluster } });
const deleteCluster = (cluster: string) =>
  server().inject({ method: "DELETE", url: `/clusters/${cluster}` });
const seedClusters = (clusters: string[]) => Promise.all(clusters.map(registerCluster));
const readClusters = async () => ({ cluster: await clusterIds(pool()) });

testModel(model, {
  start: seedClusters,
  "cluster-registers": registerCluster,
  "cluster-is-deleted": deleteCluster,
}, readClusters);
```

Vitest's own `beforeEach` stays for what the model does not describe, such as emptying the database.

## 9. Without Maude

On a machine where Maude does not start, the file reports one skipped test and nothing fails:

```text
 ↓ LIBRARY-SETTLED-CHECK > skipped, Maude not found (set MAUDE)
```

In a pipeline a skipped test would hide a broken setup. Set `SPEC_PROOF_REQUIRED=1` there, and the same situation fails:

```text
spec-proof is required here and Maude did not start (maude).
SPEC_PROOF_REQUIRED=1 turns the skipped tests into this failure.
Set MAUDE to the Maude binary.
```

## Two limits to know

- The check module must include the kernel's `STORY` module, as the check files of the tutorials do. The steps are computed with Maude's meta level, which that module brings in, and a check module without it is reported as a model that did not load.
- The tests are created while the file runs. A tool that finds tests by scanning source files for literal `it("...")` calls sees `testModel(...)` and not the tests inside it.

## Next

- [`testModel` reference](/spec-proof/reference/test-model/): the arguments, how values look in JavaScript, and every message.
- [The command](/spec-proof/reference/cli/): `steps` and `test-file`.
