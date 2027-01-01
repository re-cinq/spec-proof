---
title: mutants
description: How spec-proof changes a model one place at a time and runs your tests on each change, what it changes, and what each outcome means.
sidebar:
  order: 10
---

`spec-proof mutants` answers one question: **would your tests notice if the model were different?** It changes the model in one small place, runs your tests on the changed copy, and does that again for every place it can change. A change your tests still pass on is a **survivor**: nothing you test depends on that part of the model.

```sh
spec-proof mutants [--json] [--only <file.maude>] [--limit <n>] <check.maude> <CHECK-MODULE> -- <test command...>
```

```sh
spec-proof mutants examples/tutorials/library-settled/check.maude LIBRARY-SETTLED-CHECK -- npx vitest run examples/tutorials/library-settled
```

| Argument | Meaning |
|---|---|
| `<check.maude>` | the [check file](/spec-proof/concepts/the-check-file/) |
| `<CHECK-MODULE>` | the module in it |
| `-- <test command...>` | the command that runs your tests, started without a shell. It passes when it exits 0 |
| `--only <file.maude>` | change only this file of the model |
| `--limit <n>` | stop after the tests have run on `n` changes, and say how many changes were left out |
| `--json` | print every change and its outcome, with the counts |

The tests run first on the model as it is. If they fail there, the command stops and shows their output.

## What it changes

The files of the model are the ones the check file loads, without the kernel and without the [imported models](/spec-proof/concepts/imported-models/) under `<specs>/imports/`. An imported file is loaded unchanged in every copy, because the repository it comes from tests it. Your own files are never written: each change is made in a copy in a temporary folder. The copy works only when the model loads its own files by relative paths, so a load of one of them by a full path is refused.

| Kind | The change |
|---|---|
| `rule-removed` | a rule is deleted |
| `guard-dropped` | a conditional rule loses its condition |
| `condition-negated` | the condition of an equation or a rule becomes `not (...)`. A condition with a matching `:=`, a rewrite `=>` or an equality `=` is left alone |
| `branches-swapped` | the two branches of one `if ... then ... else ... fi` change places |

## The outcomes

| Outcome | Meaning |
|---|---|
| `killed` | the tests failed, or ran for more than 10 minutes |
| `survived` | the tests passed |
| `equivalent` | the changed model allows the same steps and reaches the same states, so no test could tell the two apart. The tests are not run |
| `invalid` | Maude did not load the changed model. The tests are not run |
| `unbounded` | Maude did not finish the changed model in time, because its states grow without bound. The tests are not run, so nothing shows whether they depend on the changed place |

A change can make the states of a model grow without bound: a counter without the guard that stops it. Maude is given ten times as long for a mutant as it took for the unchanged model, and at least ten seconds, or `SPEC_PROOF_MAUDE_TIMEOUT_MS` when that is set. A mutant it does not finish counts as `unbounded` and is listed, since the guard it changed was never put to the tests. It does not change the exit code.

## The output

One line for each survivor, one for each unbounded mutant, then the counts:

```text
specs/library/spec.maude:21  rule-removed  rl [member-returns] : { book(lentTo(M)) } => { book(onShelf) } .
specs/library/spec.maude:23  guard-dropped  not tested, its states grow without bound  crl [member-reserves] : ...
5 mutants: 2 killed, 1 survived, 1 equivalent, 0 invalid, 1 unbounded
```

The progress of the run is written to standard error. The command exits 0 when nothing survived, 1 when something did, and 2 when it could not run.

## How the tests read the changed model

The command sets two variables while your tests run. `SPEC_PROOF_MODEL_FROM` is the folder of the model, and `SPEC_PROOF_MODEL_TO` is the folder of the changed copy. [`testModel`](/spec-proof/reference/test-model/) reads a check file inside the first folder from the same place in the second. A test that reads the model in another way has to do the same, or every change survives it.

While both are set, `testModel` does not fail on [what is left out](/spec-proof/reference/test-model/#what-is-left-out) without a reason. A change counts as `killed` only when a test of your code noticed it.
