---
title: The command
description: The commands of spec-proof, their arguments and their exit codes.
sidebar:
  order: 1
---

```
usage:
  spec-proof lint [--load <check.maude>] <file.maude>...
  spec-proof check [--json] <check.maude> <CHECK-MODULE>
  spec-proof links [--fix] [--json] <spec.maude>...
  spec-proof story <check.maude> <CHECK-MODULE> <start> <statement>
  spec-proof kernel
  spec-proof version
```

`check`, `story` and `lint --load` run Maude. The binary is the one `MAUDE` points at, or `maude` on the path. `SPEC_PROOF_MAUDE_TIMEOUT_MS` stops a Maude run after that many milliseconds.

`kernel` prints the folder of the kernel the command was installed with, and `version` prints the version of the command. Maude is told about that folder on every run, so a check file anywhere can start with `load spec-proof.maude`.

## check

```sh
spec-proof check [--json] <check.maude> <CHECK-MODULE>
```

Checks one spec's model against the specs it includes, in six passes:

| Pass | What it judges |
|---|---|
| `scenarios` | each example of the spec against the model |
| `rules` | each rule: does it fire in some reachable state |
| `agreement` | what the specs say about shared subjects, in every reachable state |
| `holes` | each `holds` statement, in every reachable state |
| `amendments` | each amendment the checked spec declares: is it needed |
| `promises` | each promise, on every path from every start |

| Argument | Meaning |
|---|---|
| `<check.maude>` | the [check file](/spec-proof/concepts/the-check-file/) |
| `<CHECK-MODULE>` | the module in it, such as `LIBRARY-CHECK` |
| `--json` | print the report as [JSON](/spec-proof/reference/check-json/) |

Exits 0 with `nothing to settle`, 1 with `<n> to settle`. See [verdicts](/spec-proof/reference/verdicts/).

It refuses to run when the module does not say `eq checked = "<spec>" .`, or states no `start("<name>")`.

## story

```sh
spec-proof story <check.maude> <CHECK-MODULE> <start> <statement>
```

Tells the shortest way from one start to a state that breaks one statement.

```sh
spec-proof story examples/library/check.maude LIBRARY-CHECK library reservations:R6
```

| Argument | Meaning |
|---|---|
| `<start>` | the name of a start, as in `start("library")`; quote it in the shell when it has spaces |
| `<statement>` | a statement with a `holds` equation, such as `reservations:R6` or `agreement` |

Prints the story, or `Kept: <statement> holds in every state the model reaches.` Exits 0 in both cases. It stops with an error for a name that has no `holds`, such as a rule's or a promise's statement.

## links

```sh
spec-proof links [--fix] [--json] <spec.maude>...
```

Links every statement of each spec to the part of its model that states it. This command does not run Maude.

| Argument | Meaning |
|---|---|
| `<spec.maude>...` | one or more models, each with a `@spec` tag |
| `--fix` | first rewrite each file, replacing `@L<line>` anchors with hashes |
| `--json` | print links and problems as JSON |

Prints one line per link: the statement, its place in the spec, its place in the model, and the rule labels and operators under the tag. Then one line per problem. Exits 0 with `<n> statements linked`, 1 with `<n> to fix`. See [link tags](/spec-proof/reference/link-tags/).

## lint

```sh
spec-proof lint [--load <check.maude>] <file.maude>...
```

Checks that Maude files are formatted, readable and free of duplicates.

| Argument | Meaning |
|---|---|
| `<file.maude>...` | the files to read; give all of them in one run, because some rules look across files |
| `--load <check.maude>` | also load that file in Maude and report every warning and advisory it prints |

Prints one line per finding, `<file>:<line>  <rule>  <message>`. Exits 0 with `<n> files, nothing to fix`, 1 with `<n> to fix`. See [lint rules](/spec-proof/reference/lint-rules/).

```sh
spec-proof lint --load examples/library/check.maude kernel/*.maude examples/library/check.maude examples/library/*/spec.maude
```

## Exit codes

| Code | Meaning |
|---|---|
| 0 | nothing to fix, nothing to settle, or a story told |
| 1 | something to fix or settle, a wrong call, or an error |
