---
title: Link tags
description: The three tags that tie a model to its spec, the hash, and every problem links reports.
sidebar:
  order: 4
---

A **tag** is a [Maude](https://maude.cs.illinois.edu/) comment on a line of its own.

## The tags

| Tag | Where | Meaning |
|---|---|---|
| `*** @spec <name> <path>` | once per model file, above the module | names the spec, and where its text is relative to the model |
| `*** @stmt <id> @<anchor> <words>` | directly above what states the statement | the statement `<name>:<id>` is stated here |
| `*** @skip @<anchor> <why>` | anywhere in the model | the statement with that anchor is left out on purpose, because the model does not cover it. `links` prints every one with its reason. A statement the model says *differently* is no case for a skip: the spec or the model is wrong |

```maude
*** @spec reservations spec.md
  *** @stmt R6 @f98e031c a held book is held for a member who still has a reservation
  eq holds("reservations:R6", book(heldFor(MEMBER)) SOUP) = has(reserved(MEMBER), SOUP) .
  *** @skip @e645e441 sending email is outside what the model walks
```

## The model stamp

A tag may carry a *second* stamp after the anchor: `*** @stmt R6 @f98e031c =3b9a41c7 words`. It is the first 8 hex digits of SHA-256 over the [Maude](https://maude.cs.illinois.edu/) text the tag covers, with comments removed and runs of whitespace collapsed. `links --agree <spec.maude>...` writes or refreshes it on every tag whose anchor is stamped; `--fix` *never* touches it. When the text changes under a stamped tag, `links` reports `model-changed`. A tag with no stamp is **not a problem**; `links` prints how many statements carry none (`withoutModelStamp` in the JSON).

## What a tag covers

A `@stmt` tag covers the [Maude](https://maude.cs.illinois.edu/) statements under it, up to the **next blank line**. Tags that follow each other directly cover the same block, so one block can state two statements. One statement that states two things, such as a rule and an invariant, gets one tag over both with no blank line between.

## The anchor

| Form | Written by | Meaning |
|---|---|---|
| `@L<line>` | you | the statement on that line of the spec |
| `@<8 hex digits>` | `links --fix` | the hash of the statement's words |

The hash is the first 8 hex digits of SHA-256 over the statement's words, after these steps:

1. the list marker (`-`, `*`, `+` or `1.`) is removed,
2. the closing groups of Markdown links in brackets, such as ` ([test](a.ts), [other](b.ts)). ([plan](c.md))`, are removed, with or without punctuation around them,
3. everything is put in lower case,
4. everything but `a` to `z` and `0` to `9` is removed.

So a link survives when the spec is reordered, repunctuated or given links at the end of a line, and it **breaks when a word changes**. A line with fewer than 8 letters and digits has no hash.

A group is left out only when it opens with a link and closes the statement. A link inside the sentence, and a closing remark such as `(see [the gate](gate.md))`, are words of the statement.

## What counts as a statement

Every **list item** of the spec, outside fenced code blocks. One with no `@stmt` and no `@skip` is reported.

## What states a statement

`links --json` gives the kinds found under a tag:

| Kind | Found by |
|---|---|
| `rule` | `rl` or `crl` |
| `invariant` | an equation for `holds("...` |
| `promise` | an equation for `promise("...` |
| `example` | an equation for `scenario("...` |
| `saying` | `says(`, `shows(` or `answers(` |
| `effect` | any other `op`, `eq` or `ceq` |

## Problems

| Rule | Reported when |
|---|---|
| `spec-tag` | the model has no `@spec` tag |
| `spec-missing` | the file the `@spec` tag names does not exist |
| `unlinked-tag` | a `@stmt` tag has no anchor |
| `unstamped-tag` | a `@stmt` tag still cites `@L<line>`; run `links --fix` |
| `outdated-hash` | a `@stmt` or a `@skip` cites a line of the spec by the hash that versions up to 0.4.3 gave it, which took most closing links for words; `links --fix` writes the present hash |
| `statement-reworded` | no line of the spec carries the hash a tag cites, but a statement no other tag links shares at least 60% of the words written in the tag (Jaccard over lower-case letters and digits). The message names the line and its present words. *Never* fixed by a tool: write `@L<line>` again only after you have read the model against the new words. With `--since <git-ref>` the answer is exact: the line that carried the hash at that commit is followed through `git diff` to the statement that replaced it, and the message quotes the old and the new words; a hunk with the same number of statements on both sides maps them by position, any other by word overlap with the old line (at least 50%) |
| `statement-removed` | no line of the spec carries the hash a tag cites, and no such statement is near. A tag under which the model states nothing, and whose statement nothing names, is deleted by `links --fix`; any other stays an error. With `--since <git-ref>` a statement that is gone from the diff is reported removed with the words it read at that commit |
| `skip-stale` | no line of the spec carries the hash a `@skip` cites. `links --fix` deletes the skip, except when `--since` shows the statement was reworded: then the message quotes its present words and a person decides again |
| `section-missing` | no heading of the spec starts with a section the `@spec` tag claims. `links --fix` rewrites the claim when all statements the part links sit under one heading that no part claims |
| `model-changed` | a tag carries a model stamp (`=<8 hex digits>`) that differs from the text under it now |
| `ambiguous-link` | several lines of the spec carry the same hash |
| `duplicate-tag` | one statement id is tagged more than once |
| `untagged-name` | the model uses a name such as `"reservations:R6"` with no `@stmt R6` tag |
| `empty-tag` | nothing in the model stands under a tag |
| `unmodelled-statement` | a list item of the spec has no `@stmt` and no `@skip` |

## The JSON

```sh
spec-proof links --json <spec.maude>...
```

| Field | Meaning |
|---|---|
| `links[].statement` | `<spec>:<id>` |
| `links[].words` | the statement's words, as in the spec |
| `links[].spec` | `{ file, line, hash }` |
| `links[].model` | `{ file, line, kinds, rules, operators }` |
| `problems[]` | `{ file, line, rule, message }` |
| `withoutModelStamp` | how many linked statements carry no model stamp |
