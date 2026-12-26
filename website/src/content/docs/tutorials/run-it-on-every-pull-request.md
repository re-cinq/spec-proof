---
title: Run it on every pull request
description: Three commands in a workflow, and the exit codes a pipeline reads.
sidebar:
  order: 8
---

You will have a GitHub Actions job that lints, links and checks your specs on every pull request. You need a repository with a spec, its model and its check file, laid out as in `examples/tutorials/gate/`.

## 1. What a pipeline reads

The three commands that judge exit 0 when there is nothing to do and 1 otherwise. `story` only tells, and exits 0.

| Command | Exits 1 when |
|---|---|
| `lint` | any file has something to fix, or Maude warns while loading |
| `links` | a statement has no model, a tag has no statement, or a link is stale |
| `check` | any judgement is left to settle |

Run them in that order. A model that does not lint may not load, and a model that is not linked may leave half the spec out.

## 2. The job

spec-proof is not published yet, so the job builds it from the repository. This is what the project's own workflow does, with the paths of your specs in the last three steps:

```yaml
name: specs
on:
  pull_request:
env:
  MAUDE_VERSION: 3.5.1
  MAUDE_SHA256: 72ed1ca87e3b3d0dfc6ee1436baf154bf04c45ff97d521bec040c5e8dfc8f92c
jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/checkout@v4
        with:
          repository: re-cinq/spec-proof
          path: spec-proof
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - name: Install Maude
        run: |
          curl -fsSL -o maude.zip "https://github.com/maude-lang/Maude/releases/download/Maude${MAUDE_VERSION}/Maude-${MAUDE_VERSION}-linux-x86_64.zip"
          echo "${MAUDE_SHA256}  maude.zip" | sha256sum -c -
          unzip -q maude.zip -d "$RUNNER_TEMP/maude"
          echo "MAUDE=$RUNNER_TEMP/maude/maude" >> "$GITHUB_ENV"
      - name: Build spec-proof
        run: cd spec-proof && npm ci && npm run build
      - name: Lint
        run: node spec-proof/dist/cli.js lint --load specs/gate/check.maude spec-proof/kernel/*.maude specs/gate/*.maude
      - name: Link
        run: node spec-proof/dist/cli.js links specs/gate/spec.maude
      - name: Check
        run: node spec-proof/dist/cli.js check specs/gate/check.maude GATE-CHECK
```

Your `check.maude` loads the kernel by a relative path, so with this layout its first line is `load ../../spec-proof/kernel/all.maude`.

## 3. A limit on time

A model whose world grows without bound never finishes. Give Maude a limit so the job fails with a clear message, not a timeout of the whole workflow:

```yaml
      - name: Check
        env:
          SPEC_PROOF_MAUDE_TIMEOUT_MS: 60000
        run: node spec-proof/dist/cli.js check specs/gate/check.maude GATE-CHECK
```

When the limit is hit the command says `Maude did not finish check.maude in time: the model's world may grow without bound`. The usual causes: a counter with no top (use `upTo`), or a fact that can be added again and again (add an equation that makes two of the same collapse into one).

## 4. The report as data

`check --json` prints the same report as one JSON object: every judgement with its pass, verdict, statements, path, reached state and story. A step can post the stories on the pull request, or a later job can turn statements into lines of the spec through `links --json`. See [the check as JSON](/spec-proof/reference/check-json/).

## 5. Findings you have judged real

`check` exits 1 for as long as a `CONFLICT`, `BREAKS` or `HOLE` stands. That is on purpose: a finding is settled in the spec, by saying the change or fixing the hole, as in [settle the findings](/spec-proof/tutorials/settle-the-findings/). There is no list of accepted findings in the tool.

## In a container

The same three commands run in [the image](/spec-proof/reference/image/), which already holds Node and the pinned Maude.
