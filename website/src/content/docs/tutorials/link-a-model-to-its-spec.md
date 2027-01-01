---
title: Link a model to its spec
description: Tie every statement of a spec to the part of the model that states it, and see what happens when the spec changes.
sidebar:
  order: 7
---

You will see what `spec-proof links` reports when a spec is reworded, when a statement is added, and when one is left out on purpose. You need the gate from the earlier tutorials, or a copy of `examples/tutorials/gate/` to change.

## 1. The three tags

The **link** is written *once*, in the model, and the spec stays prose.

```maude
*** @spec gate spec.md
```

names the spec and where its text is, relative to the model. It is written once per model file.

```maude
  *** @stmt G3 @f453ea2f nobody is inside without having paid
  eq holds("gate:G3", inside(VISITOR) SOUP) = has(paid(VISITOR), SOUP) .
```

sits directly above what states the statement, with no blank line between. `f453ea2f` is a hash of the statement's own words.

```maude
  *** @skip @b16ceaf4 a radio call is outside what the model walks
```

leaves a statement out on purpose, with the reason.

## 2. You write line numbers, the command writes hashes

When you write a **tag**, cite the line of the spec: `@stmt G3 @L9 ...`. Then:

```sh
spec-proof links --fix examples/tutorials/my-gate/spec.maude
```

replaces every `@L<line>` with the hash of that line. *Never* write a hash by hand.

The hash is taken from the words in lower case, letters and digits only, without the list marker and without the groups of links that close it. So **the link follows the statement** when the spec is reordered, when its punctuation changes, and when a link at its end is added or changed.

## 3. Reword a statement

Change line 9 of `spec.md` to `- Nobody is inside without a ticket.` and run `spec-proof links` without `--fix`:

```
gate/spec.maude:33  statement-removed  no line of gate/spec.md carries @f453ea2f, which @stmt G3 cites, and no unlinked statement reads like it
gate/spec.md:9  unmodelled-statement  no @stmt tag of gate/spec.maude cites this statement (@40b79b6c); model it, or *** @skip @40b79b6c <why>
2 to fix
```

Under the count, the command prints a block `How to fix this`. It names `links --fix` for what needs no judgement, and for the rest it prints a task you can give to an agent with [the convert-spec skill](/spec-proof/reference/convert-spec-skill/). The examples on this page leave that block out.

Two problems for one change. The tag cites words that are gone, and the new words have no model. That is the point: when the meaning of a statement changes, **somebody has to look at the model again**. When you have, write `@L9` in the tag and run `--fix`. Had the tag's words been close to the new line, the problem would be `statement-reworded`, naming the line, and `--fix` would not touch it.

## 4. Add a statement

Add a line to the spec: `- A guard is told by radio when the gate opens.`

```
gate/spec.md:14  unmodelled-statement  no @stmt tag of gate/spec.maude cites this statement (@b16ceaf4); model it, or *** @skip @b16ceaf4 <why>
1 to fix
```

*Every* list item of the spec is a statement. A model that leaves part of the spec out **does not pass**.

A radio call cannot be a fact, a rule or a saying, so skip it, with the hash the message gives:

```maude
  *** @skip @b16ceaf4 a radio call is outside what the model walks
```

Skip *only* what truly cannot be modelled. A skipped statement is **never checked**, so `links` lists every one with its reason:

```
1 statement is left out of the model, for the reason given:
  gate/spec.md:14  "A guard is told by radio when the gate opens."  gate/spec.maude:27  a radio call is outside what the model walks
7 statements linked, 1 left out
```

When the model covers the statement and says something *different*, a skip hides a mistake. Correct the model or the spec.

## 5. What a link carries

```sh
spec-proof links --json examples/tutorials/gate/spec.maude
```

```json
{
  "links": [
    {
      "statement": "gate:G1",
      "words": "A visitor outside pays at a shut gate, and the gate opens for that visitor.",
      "spec": {
        "file": "examples/tutorials/gate/spec.md",
        "line": 7,
        "hash": "c06f06e7"
      },
      "model": {
        "file": "examples/tutorials/gate/spec.maude",
        "line": 26,
        "kinds": ["rule"],
        "rules": ["visitor-pays"],
        "operators": []
      }
    }
  ]
}
```

One entry per statement (the output above is cut to the first). `kinds` says what states it: `rule`, `invariant`, `promise`, `example`, `saying` or `effect`. A finding of the check names statements, and this is how a statement becomes a line of the spec.

## Every problem `links` reports

See the [link tags reference](/spec-proof/reference/link-tags/).

## Next

- [Run it on every pull request](/spec-proof/tutorials/run-it-on-every-pull-request/).
