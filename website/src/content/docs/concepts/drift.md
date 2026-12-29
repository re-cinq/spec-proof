---
title: Drift
description: How a spec and its model come apart, what links reports for each case, and what it repairs by itself.
sidebar:
  order: 11
---

A model states a spec a *second* time. From the day both exist, either can change without the other. That is **drift**, and `spec-proof links` reports every kind of it.

## How a link notices

A `@stmt` tag cites **the hash of its statement's words**. The hash ignores case, spacing and punctuation, and it follows the sentence when the sentence moves. So a moved line or a fixed comma is not drift. A changed word *is*.

## The kinds

| What happened | Rule | Repaired by `links --fix` |
|---|---|---|
| A statement was reworded | `statement-reworded` | never |
| A statement was removed, and the model still states something under its tag | `statement-removed` | never |
| A statement was removed, nothing stands under its tag and nothing names it | `statement-removed` | the tag is deleted |
| A statement was added under a claimed heading | `unmodelled-statement` | never |
| A section was added | counted as statements in sections no model claims | never |
| A heading was renamed | `section-missing` | the claim is rewritten, when every statement the part links sits under one heading no part claims |
| A skipped statement is gone | `skip-stale` | the skip is deleted |
| A skipped statement was reworded | `skip-stale` | never, when `--since` shows the rewording |
| The model under a tag was edited, the statement was not | `model-changed` | never |

## Why a reworded statement is never repaired

"Within 5 minutes" becomes "within 10 minutes". Writing the new hash into the tag would declare that the rule under it, which still says five, states the new sentence. The tool cannot know whether a changed word changed the meaning, so it **does not guess**: a person or a converter reads the model again against the new words, changes it or not, and then the tag gets its new hash.

## Reworded or removed

Both leave a tag whose hash no line carries. To tell them apart exactly, give `links` the commit the change started from:

```sh
spec-proof links --since origin/main specs/gate/spec.maude
```

It reads the spec at that commit, finds the line that carried the hash, and follows it through the diff. The message quotes the old words and the present ones:

```text
@stmt G3: line 12 of specs/gate/spec.md read "The gate closes after 5 minutes." at origin/main and line 12 now reads "The gate closes after 10 minutes."; read the model under the tag again against them
```

One reworded statement is one problem: its present line is not also reported as unmodelled.

Without `--since`, or when the spec is not in a git repository, was not there at that commit, or never carried the hash, `links` guesses from the few words written in the tag. A tag holds a summary, not the sentence, so that guess often says *removed* for a rewording. Both are errors either way.

## A model edited under an unchanged statement

The hash of the statement cannot see this. A tag can therefore carry a **second hash**, of the model text under it:

```maude
  *** @stmt G3 @9e82c4af =1c0d77aa the gate closes after a while
```

`links --agree` writes it, on every tag, once someone has read the model against the spec. From then on an edit to what stands under the tag is `model-changed` until `--agree` is run again. `--fix` never writes this stamp, so the change of a stamp is always **a line in a diff that a reviewer sees**.

A tag with no stamp is *not* a problem. `links` prints how many there are.

## On a pull request

Run `links --since` the base commit. See [run it on every pull request](/spec-proof/tutorials/run-it-on-every-pull-request/).
