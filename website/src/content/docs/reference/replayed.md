---
title: replayed
description: How spec-proof finds the rules of your models that no test replays, and lists everything the tests leave out with the reason given.
sidebar:
  order: 11
---

`spec-proof replayed` answers one question: **which parts of my models does no test ever put to the code?** A model can be wrong about the program for a long time when no test replays that rule, and `check` does not notice, because it never looks at the code.

```sh
spec-proof replayed [--json] <model.maude>... -- <test command...>
```

```sh
spec-proof replayed specs/*/spec.maude -- npx vitest run specs
```

| Argument | Meaning |
|---|---|
| `<model.maude>...` | the models whose rules have to be replayed |
| `-- <test command...>` | the command that runs all your tests, started once and without a shell. It has to exit 0 |
| `--json` | print the report as JSON |

One test rarely fires every rule: a check file that loads several models holds many rules that never fire in it. So [`testModel`](/spec-proof/reference/test-model/) does not complain about those. This command looks at all tests together.

## What counts as replayed

A rule is replayed when some test has a function for it and compares at least one of its steps. A step counts when the whole way to it can be replayed and the reader returns at least one fact the step changes.

A rule that is not replayed has to be named with its reason in the [`leftOut.rules`](/spec-proof/reference/test-model/#what-is-left-out) of some test. A rule that never fires in that test may be named too.

## The output

```text
1 rule is replayed by no test, and no test says why:
  specs/library/spec.maude:31  member-moves  library:L9
Left out by every test that meets it:
  fact refused  LIBRARY-CHECK: the library keeps no list of the people it turned away
Left out by one test and covered by another:
  rule member-returns  LOANS-CHECK: this test is about borrowing
Forbidden calls that are not tried:
  member-returns  LIBRARY-CHECK: the desk takes back any book, also one it never lent
5 of 6 rules replayed, 0 left out with a reason, 1 unexplained
```

| Block | What to do with it |
|---|---|
| replayed by no test | add a start from which the rule fires and a function that does it, or give the reason |
| left out by every test | read the reasons. Nothing compares these parts of the model with the code |
| left out by one test, covered by another | nothing, when the other test covers the same case |
| forbidden calls not tried | read the reasons. The model says no and the code may say yes |

The words after a rule are the [statements](/spec-proof/reference/link-tags/) it stands for. The command exits 0 when every rule is replayed or explained, 1 when one is not, and 2 when it could not run.

## What it does not tell

It says that a rule is put to the code, not that every case of it is. [`spec-proof mutants`](/spec-proof/reference/mutants/) shows whether the tests depend on its guards. Statements that are no rule, such as an invariant or a saying, are judged by [`check`](/spec-proof/concepts/the-check-file/) alone.

## How the tests report

The command sets `SPEC_PROOF_REPLAYED_TO` to a temporary folder while your tests run, and each `testModel` call writes there what it replays. It also sets `SPEC_PROOF_REQUIRED=1`, so missing Maude or a function that is still `notWrittenYet()` fails the run.
