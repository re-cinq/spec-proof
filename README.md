# spec-proof

Write a spec as a small Maude model, and let a machine look at every state the model can reach: it finds where a new spec contradicts an older one, where it breaks its own rule, and tells each finding as a short story in plain words.

Nothing in the kernel names a product, a language or a framework. A model describes behaviour as facts and rules, a screen as which part shows what, and a service as what it answers.

## What works today

| Piece | What it does |
|---|---|
| `kernel/` | The shared Maude modules: state, clock, agreement between statements, screen, service, phrases, story |
| `spec-proof lint` | Checks that Maude files are formatted, readable and free of duplicates, and that Maude loads them without a warning |
| `spec-proof story` | Finds the shortest way a model breaks one statement and tells it in the specs' own phrases |
| `examples/library/` | Two specs of a lending library, the second written on top of the first, with planted findings |
| `Dockerfile` | An image with Node, a pinned Maude and the command, for a pipeline station |

Not built yet: the full check (holes, undeclared breaks, declared amendments in one report), the link from a spec's statements to its model, test generation, and the skills that convert a spec with their success measurements.

## Try it

Maude 3.5.1 is needed. Point `MAUDE` at the binary, or have `maude` on the path.

```sh
npm ci && npm run build
export MAUDE=~/.local/share/maude-3.5.1/maude

node dist/cli.js story examples/library/check.maude LIBRARY-CHECK library reservations:R6
node dist/cli.js lint --load examples/library/check.maude kernel/*.maude examples/library/check.maude examples/library/*/spec.maude
```

The story command prints:

```
Given:
     Anna is a member.
     Ben is a member.
     The book is on the shelf.
1. A member borrows the book.
     Anna has the book.
2. Another member reserves the book.
     Ben has a reservation.
3. The member returns the book.
     The book is held for Ben.
4. The member gives the reservation up.
     Ben no longer has a reservation.
Broken: reservations:R6, a held book is held for a member who still has a reservation.
```

## How a model is written

- **State** is a soup of facts in braces: `{ member(anna) book(onShelf) }`.
- **A rule** says what can happen and carries a label: `rl [member-borrows] : ... => ... .`
- **A statement that must always hold** is `holds("<spec>:<id>", soup)`, with an equation for any soup.
- **A later spec changes an older one** without editing it: the older effect is an `[owise]` equation, the later one overrides it and declares `eq amended("<spec>:<id>") = true .`
- **What a screen shows and a service answers** are sayings: `shows(statement, part, property, value)` and `answers(statement, request, property, value)`. Two statements that give one subject two values break the statement `agreement`.
- **Words** sit beside what they describe: `say(fact)`, `act('rule-label)`, `claim("<spec>:<id>")`. A missing phrase is printed in the story as missing, and the linter reports it.

Library files carry no `load` lines. One `check.maude` per spec loads the kernel and the specs it leans on, and states where a search starts with `start("<name>")`.

## What the linter checks

- **Format:** no tabs, no trailing spaces, lines up to 120 characters, two spaces for a statement and four or more for its continuation, comments as `*** `, one final newline, a first line saying what the file holds.
- **Names:** modules in `CAPITALS-WITH-HYPHENS`, rule labels in `lower-case-with-hyphens`, operators in `camelCase`, variables as whole words in capitals, no operator with more than five arguments, no unused variable, every rule labelled.
- **Duplicates:** an operator, a rule label, a whole statement, an equation's left side, a phrase or a statement tag written twice.
- **Stories:** every fact, rule and statement has its phrase, and every `holds` answers in every state.
- **Maude itself:** with `--load`, any warning or advisory Maude prints while loading.

Rules that look across files (phrases, duplicates) need all the files in one run.

## The image

```sh
docker build -t spec-proof:local .
docker run --rm -v "$PWD":/work spec-proof:local story examples/library/check.maude LIBRARY-CHECK library lending:L3
```

`.github/workflows/ci.yml` runs the tests and the linter on every pull request. `.github/workflows/image.yml` builds and pushes the image on a `v*` tag. Neither has run on GitHub yet.
