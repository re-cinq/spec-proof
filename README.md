<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/banner-dark.svg">
  <img src=".github/assets/banner-light.svg" alt="Two sentences of a spec, and the four steps by which they contradict each other." width="100%">
</picture>

# spec-proof

### Find where your specs contradict each other, before the code does.

**A machine walks every state your specs allow and tells each contradiction as a short story in plain words.**

[![ci](https://img.shields.io/github/actions/workflow/status/re-cinq/spec-proof/ci.yml?branch=main&style=flat-square&label=ci)](https://github.com/re-cinq/spec-proof/actions/workflows/ci.yml)
[![docs](https://img.shields.io/badge/docs-re--cinq.github.io-4a55cc?style=flat-square)](https://re-cinq.github.io/spec-proof/)
[![npm](https://img.shields.io/npm/v/%40re-cinq%2Fspec-proof?style=flat-square&color=4a55cc)](https://www.npmjs.com/package/@re-cinq/spec-proof)
[![license](https://img.shields.io/badge/license-MIT-1fc16b?style=flat-square)](LICENSE)
[![node](https://img.shields.io/badge/node-22%2B-1fc16b?style=flat-square)](https://nodejs.org/)
[![maude](https://img.shields.io/badge/maude-3.5.1-5664f4?style=flat-square)](https://github.com/maude-lang/Maude/releases)

[**Docs**](https://re-cinq.github.io/spec-proof/) · [Quick start](#quick-start) · [Tutorials](https://re-cinq.github.io/spec-proof/tutorials/read-your-first-story/) · [The library example](examples/library/)

</div>

---

## Why

A spec says what a system does. A second spec, written months later, says what a new feature does. Somewhere the two disagree, and nobody notices until the code is written and a tester falls into the gap.

With spec-proof each spec, written in plain language, is converted into a mathematical model in [Maude](https://maude.cs.illinois.edu/), by hand or by an agent. A machine then looks at every state the model can reach and tells you where the specs disagree, as the shortest list of steps that gets there.

## What it answers

**`check`** *Does my new spec break an older one, or itself?*
One verdict for every example, rule, statement, amendment and promise. A change the spec owns up to is `AMENDS`. One it does not is `BREAKS`.

**`story`** *Show me how.*
The shortest way from a starting state to a broken statement, in the phrases the spec itself gives.

**`links`** *Is every sentence of the spec in the model?*
Each statement is tied to the part of the model that states it by a hash of its words. A statement left out is reported, and so is one reworded or removed since, a renamed heading, and a model edited under a statement that did not change (`links --agree` stamps the model). Every statement skipped on purpose is listed with its reason. `links --fix` repairs only what needs no judgement: hashes, tags of removed statements that model nothing, a `@skip` of a statement that is gone, a renamed heading. Fenced code blocks of a spec are not spec text. `links --since <git-ref>` reads the spec as it was at that commit, so a statement whose hash is gone is reported as reworded into the line that took its place, or as removed, rather than guessed from word overlap.

**`lint`** *Can a person read this model?*
Format, names, duplicates, a phrase for every fact and rule, and every warning [Maude](https://maude.cs.illinois.edu/) prints while loading.

**`testModel`** *Does my code do what the model says?*
In your own Vitest run, you give a table from the model's names to your functions. Every step the model allows is replayed on the code, and the state the code is in is compared with the state the model expects. Every call the model forbids is made too, and the code must leave the state as it was. A fact the test does not read, and a rule that fires and has no function, fail the run until the test says why (`leftOut`).

```ts
import { testModel } from "@re-cinq/spec-proof/vitest";

testModel({ checkFile: "specs/library/check.maude", module: "LIBRARY-CHECK" }, {
  start: openLibrary,
  "member-borrows": borrowBook,
  "member-reserves": reserveBook,
  "member-returns": returnBook,
}, readLibrary);
```

**`mutants`** *Would my tests notice if the model were different?*
The model is changed one small place at a time, your test command runs on each changed copy, and every change it did not notice is listed.

```sh
spec-proof mutants specs/library/check.maude LIBRARY-CHECK -- npx vitest run specs/library
```

**`replayed`** *Which rules does no test put to my code?*
Your tests run once. Every rule none of them replays and every fact none compares is listed when no test says why, next to the reasons that were given.

```sh
spec-proof replayed specs/*/spec.maude -- npx vitest run specs
```

`spec-proof test-file` writes the file for `testModel`, and `spec-proof steps` lists what it will run. More in [test your code against the model](https://re-cinq.github.io/spec-proof/tutorials/test-your-code-against-the-model/).

## Quick start

You need Node 22 or newer and [Maude 3.5.1](https://re-cinq.github.io/spec-proof/start/install/).

```sh
npm install -g @re-cinq/spec-proof
export MAUDE=~/.local/share/maude-3.5.1/maude

git clone https://github.com/re-cinq/spec-proof.git && cd spec-proof
spec-proof check examples/library/check.maude LIBRARY-CHECK
```

The clone is only for the example. In a repository of your own, a check file starts with `load spec-proof.maude` and needs nothing else from here.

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
      reaches: member(Member.anna) member(Member.ben) book(heldFor(Member.ben))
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

That is the report cut to its findings; the full one also lists scenarios, rules and amendments. The spec lets a member give a reservation up, and never says what happens to the book held for that member. The check found that before a line of code was written.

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
  eq lend(MEMBER, book(Shelf.onShelf) SOUP) = book(lentTo(MEMBER)) SOUP [owise] .
  rl [member-borrows] : { member(MEMBER) book(Shelf.onShelf) SOUP } =>
    { lend(MEMBER, member(MEMBER) book(Shelf.onShelf) SOUP) } .

  *** @stmt L2 @19e80632 the member who has the book returns it, and it is back on the shelf
  op giveBack : Member Soup -> Soup .
  eq giveBack(MEMBER, book(lentTo(MEMBER)) SOUP) = book(Shelf.onShelf) SOUP [owise] .
  rl [member-returns] : { book(lentTo(MEMBER)) SOUP } => { giveBack(MEMBER, book(lentTo(MEMBER)) SOUP) } .

  *** @stmt L3 @d0a6d048 a member who asks for a book that nobody has gets it
  eq holds("lending:L3", refused(MEMBER) SOUP) = false .
  eq holds("lending:L3", SOUP) = true [owise] .

  eq say(book(Shelf.onShelf)) = "The book is on the shelf." .
  eq act('member-borrows) = "A member borrows the book." .
  eq claim("lending:L3") = "a member who asks for a book that nobody has gets it." .
```

A state is a soup of facts in braces. A rule says what can happen. `holds` says what must be true in every state. `say`, `act` and `claim` are the words a story is told in.

## Reading the report

Every line of the report starts with one word, the verdict. It answers a single question: is this line fine, or does somebody have to do something?

In the library example the older spec, lending, says how a book is borrowed and returned. The newer spec, reservations, adds that a returned book can be held for the member who reserved it.

The first three verdicts mean the line is fine and nobody has to do anything.

| Word | In plain words | In the library |
|---|---|---|
| `ok` | Checked, and it holds everywhere. | No path leads to a book on the shelf while somebody has a reservation. |
| `AMENDS` | The new spec contradicts the old one, and it says so. A change made on purpose. | Lending says the book is on the shelf or with a member. Reservations adds a third place, "held", and declares that it rewrites that sentence. |
| `needed` | The tool tested that claim: with the old sentence left as it was, something does go wrong. The declared change is real. | With lending as written, a returned book goes to the shelf while Ben still has a reservation. |

The other six mean somebody has to act. Each of them counts towards the last line of the report, `4 to settle`, and makes the command exit 1.

| Word | In plain words | In the library |
|---|---|---|
| `BREAKS` | The new spec contradicts the old one and does **not** say so. Probably nobody noticed. | Lending says a member who asks for a book nobody has gets it. Reservations turns Anna away from a held book. |
| `CONFLICT` | Two sentences give one screen or one request two different answers at the same moment. | For a held book, lending answers `POST /loans` with 201 and reservations with 409. |
| `HOLE` | The new spec contradicts **itself**, or promises something that never happens. | Ben gives his reservation up, and the book stays held for him for ever. |
| `FAILS` | The spec gives an example, and the model of that same spec disagrees with it. One of the two is written wrong. | (none in the library) |
| `DEAD` | Something the spec says can happen never can, from where the check starts. Nothing about it was checked. | (none in the library) |
| `UNNEEDED` | The spec says it changes an old sentence, but nothing is different with the old sentence left alone. A change claimed and not made. | (none in the library) |

So `AMENDS` and `BREAKS` are the same event, an old sentence no longer true. The only difference is whether the new spec owns up to it.

Under each line that needs you, the report gives the steps that lead there and tells them as a story. More in [the verdicts reference](https://re-cinq.github.io/spec-proof/reference/verdicts/).

## Docs

| | |
|---|---|
| **Start** | [What spec-proof is](https://re-cinq.github.io/spec-proof/start/what-is-spec-proof/) · [Install](https://re-cinq.github.io/spec-proof/start/install/) · [Quick start](https://re-cinq.github.io/spec-proof/start/quick-start/) |
| **Tutorials** | [Read your first story](https://re-cinq.github.io/spec-proof/tutorials/read-your-first-story/) · [Write your first model](https://re-cinq.github.io/spec-proof/tutorials/write-your-first-model/) · [Build on an older spec](https://re-cinq.github.io/spec-proof/tutorials/build-on-an-older-spec/) · [Settle the findings](https://re-cinq.github.io/spec-proof/tutorials/settle-the-findings/) · [Model a screen and a service](https://re-cinq.github.io/spec-proof/tutorials/model-a-screen-and-a-service/) · [Promise what happens in the end](https://re-cinq.github.io/spec-proof/tutorials/promise-what-happens-in-the-end/) · [Link a model to its spec](https://re-cinq.github.io/spec-proof/tutorials/link-a-model-to-its-spec/) · [Run it on every pull request](https://re-cinq.github.io/spec-proof/tutorials/run-it-on-every-pull-request/) · [Test your code against the model](https://re-cinq.github.io/spec-proof/tutorials/test-your-code-against-the-model/) |
| **Concepts** | [Soup and facts](https://re-cinq.github.io/spec-proof/concepts/soup-and-facts/) · [Rules](https://re-cinq.github.io/spec-proof/concepts/rules/) · [Statements](https://re-cinq.github.io/spec-proof/concepts/statements/) · [Amendments](https://re-cinq.github.io/spec-proof/concepts/amendments/) · [Promises](https://re-cinq.github.io/spec-proof/concepts/promises/) · [Sayings and agreement](https://re-cinq.github.io/spec-proof/concepts/sayings-and-agreement/) · [Phrases and stories](https://re-cinq.github.io/spec-proof/concepts/phrases-and-stories/) · [The check file](https://re-cinq.github.io/spec-proof/concepts/the-check-file/) · [The shared vocabulary](https://re-cinq.github.io/spec-proof/concepts/shared-vocabulary/) · [Drift](https://re-cinq.github.io/spec-proof/concepts/drift/) |
| **Reference** | [The command](https://re-cinq.github.io/spec-proof/reference/cli/) · [Verdicts](https://re-cinq.github.io/spec-proof/reference/verdicts/) · [The check as JSON](https://re-cinq.github.io/spec-proof/reference/check-json/) · [Link tags](https://re-cinq.github.io/spec-proof/reference/link-tags/) · [Lint rules](https://re-cinq.github.io/spec-proof/reference/lint-rules/) · [Kernel modules](https://re-cinq.github.io/spec-proof/reference/kernel-modules/) · [The image](https://re-cinq.github.io/spec-proof/reference/image/) · [testModel](https://re-cinq.github.io/spec-proof/reference/test-model/) · [mutants](https://re-cinq.github.io/spec-proof/reference/mutants/) · [replayed](https://re-cinq.github.io/spec-proof/reference/replayed/) |

The pages are in [`website/src/content/docs/`](website/src/content/docs/) and read as plain Markdown too.

## What is in the box

| Piece | What it is |
|---|---|
| [`kernel/`](kernel/) | Nine [Maude](https://maude.cs.illinois.edu/) modules: state, phrases, clock, agreement, screen, service, reach, story, promise |
| `spec-proof` | The command: `check`, `story`, `links`, `lint` (`--fix` rewrites a stale generated index), `index`, `vocabulary`, `steps`, `test-file`, `mutants` and `replayed` for tests, and `workspace` and `prompt` for running the skill under any agent tool |
| `@re-cinq/spec-proof/vitest` | `testModel`, which tests real JavaScript functions against a model inside a Vitest run |
| [`examples/library/`](examples/library/) | Two specs of a lending library with planted findings |
| [`examples/tutorials/`](examples/tutorials/) | The models the tutorials build, checked in CI |
| [`skills/convert-spec/`](skills/convert-spec/SKILL.md) | The instructions an agent follows to turn a spec in prose into a mathematical model |
| [`eval/`](eval/) | A corpus with planted contradictions that measures that skill; see [how](docs/conversion-eval.md) |
| [`examples/library/vocabulary/`](examples/library/vocabulary/) | The words both library specs share, as a module that only names things |
| [`Dockerfile`](Dockerfile) | An image with Node, a pinned [Maude](https://maude.cs.illinois.edu/), the command, the skill and the worked example |

## In a container

```sh
docker run --rm -v "$PWD":/work ghcr.io/re-cinq/spec-proof:latest check examples/library/check.maude LIBRARY-CHECK
```

---

<div align="center">

Built at [re:cinq](https://re-cinq.com) on [Maude](https://maude.cs.illinois.edu/). Released under the [MIT licence](LICENSE).

</div>
