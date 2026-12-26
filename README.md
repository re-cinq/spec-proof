<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/banner-dark.svg">
  <img src=".github/assets/banner-light.svg" alt="Two sentences of a spec, and the four steps by which they contradict each other." width="100%">
</picture>

# spec-proof

### Find where your specs contradict each other, before the code does.

**Every reachable state walked. Every finding told as a story in plain words. No product, language or framework in the kernel.**

[![ci](https://img.shields.io/github/actions/workflow/status/re-cinq/spec-proof/ci.yml?branch=main&style=flat-square&label=ci)](https://github.com/re-cinq/spec-proof/actions/workflows/ci.yml)
[![docs](https://img.shields.io/badge/docs-re--cinq.github.io-4a55cc?style=flat-square)](https://re-cinq.github.io/spec-proof/)
[![node](https://img.shields.io/badge/node-22%2B-1fc16b?style=flat-square)](https://nodejs.org/)
[![maude](https://img.shields.io/badge/maude-3.5.1-5664f4?style=flat-square)](https://github.com/maude-lang/Maude/releases)

[**Docs**](https://re-cinq.github.io/spec-proof/) · [Quick start](#quick-start) · [Tutorials](https://re-cinq.github.io/spec-proof/tutorials/read-your-first-story/) · [The library example](examples/library/)

</div>

---

## Why

A spec says what a system does. A second spec, written months later, says what a new feature does. Somewhere the two disagree, and nobody notices until the code is written and a tester falls into the gap.

With spec-proof you write each spec a second time as a small [Maude](https://maude.cs.illinois.edu/) model. A machine then looks at every state the model can reach and tells you where the specs disagree, as the shortest list of steps that gets there.

## What it answers

**`check`** *Does my new spec break an older one, or itself?*
One verdict for every example, rule, statement, amendment and promise. A change the spec owns up to is `AMENDS`. One it does not is `BREAKS`.

**`story`** *Show me how.*
The shortest way from a starting state to a broken statement, in the phrases the spec itself gives.

**`links`** *Is every sentence of the spec in the model?*
Each statement is tied to the part of the model that states it by a hash of its words. A statement left out is reported, and so is one reworded since.

**`lint`** *Can a person read this model?*
Format, names, duplicates, a phrase for every fact and rule, and every warning Maude prints while loading.

## Quick start

You need Node 22 or newer and [Maude 3.5.1](https://re-cinq.github.io/spec-proof/start/install/).

```sh
git clone https://github.com/re-cinq/spec-proof.git && cd spec-proof
npm ci && npm run build
export MAUDE=~/.local/share/maude-3.5.1/maude

node dist/cli.js check examples/library/check.maude LIBRARY-CHECK
```

Two specs of a lending library, the second written on top of the first, 15 statements between them. The check walks all 36 states they allow:

```
check of reservations
  walked    library: 36 states
agreement
  AMENDS    taken twice for slot book.action of screen borrow: lending:L5 against reservations:R7 (amended by reservations:R7)
  CONFLICT  two values for status of request POST /loans: lending:L6 against reservations:R8
holes
  BREAKS    lending:L3 (from library)
  AMENDS    lending:L4 (amended by reservations:R3; from library)
  ok        reservations:R3
  HOLE      reservations:R6 (from library)
      member-borrows > member-reserves > member-returns > member-cancels
      reaches: member(anna) member(ben) book(heldFor(ben))
      | Given:
      |      Anna is a member.
      |      Ben is a member.
      |      The book is on the shelf.
      | 1. A member borrows the book.
      |      Anna has the book.
      | 2. Another member reserves the book.
      |      Ben has a reservation.
      | 3. The member returns the book.
      |      The book is held for Ben.
      | 4. The member gives the reservation up.
      |      Ben no longer has a reservation.
      | Broken: reservations:R6, a held book is held for a member who still has a reservation.
promises
  HOLE      reservations:R9 (from library)
4 to settle
```

That is the report cut to its findings; the full one also lists scenarios, rules and amendments. The spec lets a member give a reservation up, and never says what happens to the book held for that member. Found before a line of code.

## How it works

```mermaid
flowchart LR
    spec["<b>spec.md</b><br/>prose, one statement<br/>per list item"] -- "@stmt tags" --> model["<b>spec.maude</b><br/>facts, rules,<br/>statements"]
    older["models of the specs<br/>it builds on"] --> check
    model --> check["<b>check.maude</b><br/>where a search starts"]
    check --> walk["Maude walks every<br/>reachable state"]
    walk --> verdicts["a verdict<br/>per statement"]
    verdicts --> story["a story<br/>per finding"]
```

The older model is never edited. The newer one declares which statements it rewrites, and the check tests each declaration: it takes the older statement as written and looks for what breaks.

## A model in twenty lines

Three sentences of [`examples/library/lending/spec.md`](examples/library/lending/spec.md):

```md
- A member borrows the book from the shelf.
- The member who has the book returns it, and it is back on the shelf.
- A member who asks for a book that nobody has gets it.
```

and what states them in [`spec.maude`](examples/library/lending/spec.maude):

```maude
  *** @stmt L1 @32724857 a member borrows the book from the shelf
  op lend : Member Soup -> Soup .
  eq lend(MEMBER, book(onShelf) SOUP) = book(lentTo(MEMBER)) SOUP [owise] .
  rl [member-borrows] : { member(MEMBER) book(onShelf) SOUP } => { lend(MEMBER, member(MEMBER) book(onShelf) SOUP) } .

  *** @stmt L2 @19e80632 the member who has the book returns it, and it is back on the shelf
  op giveBack : Member Soup -> Soup .
  eq giveBack(MEMBER, book(lentTo(MEMBER)) SOUP) = book(onShelf) SOUP [owise] .
  rl [member-returns] : { book(lentTo(MEMBER)) SOUP } => { giveBack(MEMBER, book(lentTo(MEMBER)) SOUP) } .

  *** @stmt L3 @d0a6d048 a member who asks for a book that nobody has gets it
  eq holds("lending:L3", refused(MEMBER) SOUP) = false .
  eq holds("lending:L3", SOUP) = true [owise] .

  eq say(book(onShelf)) = "The book is on the shelf." .
  eq act('member-borrows) = "A member borrows the book." .
  eq claim("lending:L3") = "a member who asks for a book that nobody has gets it." .
```

A state is a soup of facts in braces. A rule says what can happen. `holds` says what must be true in every state. `say`, `act` and `claim` are the words a story is told in.

## Verdicts

`check` exits 1 while anything is left to settle.

| Verdict | Meaning | Settled |
|---|---|---|
| `ok` | an example agrees, a rule fires, a statement holds in every reachable state, a promise is kept | yes |
| `AMENDS` | an older statement is broken or contradicted, and the spec declares which of its statements rewrites it | yes |
| `needed` | a declared amendment, left out, breaks one of the spec's own statements | yes |
| `FAILS` | an example of the spec does not agree with its model | no |
| `DEAD` | a rule fires in no state the model reaches | no |
| `CONFLICT` | two statements say different things about one subject, undeclared | no |
| `BREAKS` | an older statement is broken and the spec does not say so | no |
| `HOLE` | the spec breaks its own statement, or a promise is never kept | no |
| `UNNEEDED` | a declared amendment changes nothing | no |

## Docs

| | |
|---|---|
| **Start** | [What spec-proof is](https://re-cinq.github.io/spec-proof/start/what-is-spec-proof/) · [Install](https://re-cinq.github.io/spec-proof/start/install/) · [Quick start](https://re-cinq.github.io/spec-proof/start/quick-start/) |
| **Tutorials** | [Read your first story](https://re-cinq.github.io/spec-proof/tutorials/read-your-first-story/) · [Write your first model](https://re-cinq.github.io/spec-proof/tutorials/write-your-first-model/) · [Build on an older spec](https://re-cinq.github.io/spec-proof/tutorials/build-on-an-older-spec/) · [Settle the findings](https://re-cinq.github.io/spec-proof/tutorials/settle-the-findings/) · [Model a screen and a service](https://re-cinq.github.io/spec-proof/tutorials/model-a-screen-and-a-service/) · [Promise what happens in the end](https://re-cinq.github.io/spec-proof/tutorials/promise-what-happens-in-the-end/) · [Link a model to its spec](https://re-cinq.github.io/spec-proof/tutorials/link-a-model-to-its-spec/) · [Run it on every pull request](https://re-cinq.github.io/spec-proof/tutorials/run-it-on-every-pull-request/) |
| **Concepts** | [Soup and facts](https://re-cinq.github.io/spec-proof/concepts/soup-and-facts/) · [Rules](https://re-cinq.github.io/spec-proof/concepts/rules/) · [Statements](https://re-cinq.github.io/spec-proof/concepts/statements/) · [Amendments](https://re-cinq.github.io/spec-proof/concepts/amendments/) · [Promises](https://re-cinq.github.io/spec-proof/concepts/promises/) · [Sayings and agreement](https://re-cinq.github.io/spec-proof/concepts/sayings-and-agreement/) · [Phrases and stories](https://re-cinq.github.io/spec-proof/concepts/phrases-and-stories/) · [The check file](https://re-cinq.github.io/spec-proof/concepts/the-check-file/) |
| **Reference** | [The command](https://re-cinq.github.io/spec-proof/reference/cli/) · [Verdicts](https://re-cinq.github.io/spec-proof/reference/verdicts/) · [The check as JSON](https://re-cinq.github.io/spec-proof/reference/check-json/) · [Link tags](https://re-cinq.github.io/spec-proof/reference/link-tags/) · [Lint rules](https://re-cinq.github.io/spec-proof/reference/lint-rules/) · [Kernel modules](https://re-cinq.github.io/spec-proof/reference/kernel-modules/) · [The image](https://re-cinq.github.io/spec-proof/reference/image/) |

The pages are in [`website/src/content/docs/`](website/src/content/docs/) and read as plain Markdown too.

## What is in the box

| Piece | What it is |
|---|---|
| [`kernel/`](kernel/) | Nine Maude modules: state, phrases, clock, agreement, screen, service, reach, story, promise |
| `spec-proof` | The command: `check`, `story`, `links`, `lint` |
| [`examples/library/`](examples/library/) | Two specs of a lending library with planted findings |
| [`examples/tutorials/`](examples/tutorials/) | The models the tutorials build, checked in CI |
| [`skills/convert-spec/`](skills/convert-spec/SKILL.md) | The instructions an agent follows to turn a spec in prose into a model |
| [`eval/`](eval/) | A corpus with planted contradictions that measures that skill; see [how](docs/conversion-eval.md) |
| [`Dockerfile`](Dockerfile) | An image with Node, a pinned Maude and the command |

**Not there yet:** the package is not on npm and no image is published, so you build from source. Generating tests from a model is not built.

## In a container

```sh
docker build -t spec-proof:local .
docker run --rm -v "$PWD":/work spec-proof:local check examples/library/check.maude LIBRARY-CHECK
```

---

<div align="center">

Built at [re:cinq](https://re-cinq.com) on [Maude](https://maude.cs.illinois.edu/).

</div>
