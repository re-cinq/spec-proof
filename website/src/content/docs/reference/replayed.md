---
title: replayed
description: How spec-proof finds the rules and facts of your models that no test puts to the code, and lists everything the tests leave out with the reason given.
sidebar:
  order: 11
---

`spec-proof replayed` answers one question: **which parts of my models does no test ever put to the code?** A model can be wrong about the program for a long time when no test replays that rule or compares that fact, and `check` does not notice, because it never looks at the code.

```sh
spec-proof replayed [--json] <model.maude>... -- <test command...>
```

```sh
spec-proof replayed specs/*/spec.maude -- npx vitest run specs
```

| Argument | Meaning |
|---|---|
| `<model.maude>...` | the models whose rules and facts have to be tested. Two rules with one label are refused, since the report could not tell them apart |
| `-- <test command...>` | the command that runs all your tests, started once and without a shell. It has to exit 0 |
| `--json` | print the report as JSON |

One test rarely fires every rule: a check file that loads several models holds many rules that never fire in it. So [`testModel`](/spec-proof/reference/test-model/) does not complain about those. This command looks at all tests together.

## What counts as replayed

A rule is replayed when at least one of its steps ran, passed and was compared: the reader returned a fact the step changes, or the step changes none. A fact is compared when the reader returned it in such a step. A test that is filtered out or skipped counts for nothing, and a test says nothing of a rule or a fact whose file its check file does not load.

The facts of a model are the operators its files declare with the range `Fact`, and the constructors of a sort declared below `Fact`. One that the model never reaches stands for what must never happen: return it from a [reader](/spec-proof/reference/test-model/#how-values-of-the-model-look-in-javascript), and a test fails when the code gets there.

The command reads a model line by line. It stops, with the file and the line, where it would miss a rule or a fact: at two statements on one line, and at a membership (`mb` or `cmb`) that makes a term a `Fact`.

A rule or a fact that no test covers has to be named with its reason in the [`leftOut`](/spec-proof/reference/test-model/#what-is-left-out) of some test. A rule that never fires in that test may be named too.

## The output

```text
1 rule is replayed by no test, and no test says why:
  specs/library/spec.maude:31  member-moves  library:L9
1 fact is compared by no test, and no test says why:
  specs/library/spec.maude:12  address  library:L9
Left out by every test that meets it:
  fact refused  LIBRARY-CHECK: the library keeps no list of the people it turned away
Left out by one test and covered by another:
  rule member-returns  LOANS-CHECK: this test is about borrowing
Forbidden calls that are left out:
  member-returns  LIBRARY-CHECK: the desk takes back any book, also one it never lent
5 of 6 rules replayed, 0 left out with a reason, 1 unexplained
3 of 5 facts compared, 1 left out with a reason, 1 unexplained
```

| Block | What to do with it |
|---|---|
| replayed by no test | add a start from which the rule fires and a function that does it, or give the reason |
| compared by no test | return the fact from the reader of a test whose steps use it, or give the reason |
| left out by every test | read the reasons. Nothing compares these parts of the model with the code |
| left out by one test, covered by another | nothing, when the other test covers the same case |
| forbidden calls left out | read the reasons. The model says no and the code says yes |

The words after a rule or a fact in the first two blocks are the [statements](/spec-proof/reference/link-tags/) it stands for. The command exits 0 when every rule and every fact is covered or explained, 1 when one is not, and 2 when it could not run.

## What it does not tell

It says that a rule is put to the code, not that every case of it is. [`spec-proof mutants`](/spec-proof/reference/mutants/) shows whether the tests depend on its guards. Invariants and sayings are judged by [`check`](/spec-proof/concepts/the-check-file/) alone.

## How the tests report

The command sets `SPEC_PROOF_REPLAYED_TO` to a temporary folder while your tests run, and each `testModel` call writes there what its tests compared, once they have run. It also sets `SPEC_PROOF_REQUIRED=1`, so missing Maude or a function that is still `notWrittenYet()` fails the run.
