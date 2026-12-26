# spec-proof

Write a spec as a small Maude model, and let a machine look at every state the model can reach: it finds where a new spec contradicts an older one, where it breaks its own rule, and tells each finding as a short story in plain words.

Nothing in the kernel names a product, a language or a framework. A model describes behaviour as facts and rules, a screen as which part shows what, and a service as what it answers.

## What works today

| Piece | What it does |
|---|---|
| `kernel/` | The shared Maude modules: state, clock, agreement between statements, screen, service, phrases, story |
| `spec-proof lint` | Checks that Maude files are formatted, readable and free of duplicates, and that Maude loads them without a warning |
| `spec-proof check` | Checks one spec's model against the specs it includes and gives every example, statement, amendment and promise a verdict, as text or `--json` |
| `spec-proof links` | Links every statement of a spec to the part of the model that states it, and reports a statement with no model, a tag with no statement and a link gone stale |
| `spec-proof story` | Finds the shortest way a model breaks one statement and tells it in the specs' own phrases |
| `examples/library/` | Two specs of a lending library, the second written on top of the first, with planted findings |
| `Dockerfile` | An image with Node, a pinned Maude and the command, for a pipeline station |

Not built yet: test generation with the bindings from model names to code, and the skills that convert a spec with their success measurements.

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
- **A later spec changes an older one** without editing it: the older effect is an `[owise]` equation, the later one overrides it unless `withdrawn("<spec>:<id>", soup)`, and declares which of its statements does so: `eq amendedBy("<older>:<id>") = "<newer>:<id>" .`
- **What must happen in the end** is `promise("<spec>:<id>")`, a temporal formula over `there(fact)` and `kept("<spec>:<id>")`.
- **What a screen shows and a service answers** are sayings: `shows(statement, part, property, value)` and `answers(statement, request, property, value)`. Two statements that give one subject two values break the statement `agreement`.
- **Words** sit beside what they describe: `say(fact)`, `act('rule-label)`, `claim("<spec>:<id>")`. A missing phrase is printed in the story as missing, and the linter reports it.

Library files carry no `load` lines. One `check.maude` per spec loads the kernel and the specs it leans on, and states where a search starts with `start("<name>")`.

## What the check reports

`spec-proof check <check.maude> <CHECK-MODULE>` exits 1 when anything is left to settle. The check module says which spec it checks with `eq checked = "<spec>" .`

| Verdict | Meaning | Settled |
|---|---|---|
| `ok` | an example agrees, a statement holds in every reachable state, a promise is kept | yes |
| `AMENDS` | an older statement is broken, and the spec declares which of its statements rewrites it | yes |
| `needed` | a declared amendment, left out, breaks one of the spec's own statements | yes |
| `FAILS` | an example of the spec does not agree with its model | no |
| `CONFLICT` | two statements say different things about one subject, undeclared | no |
| `BREAKS` | an older statement is broken and the spec does not say so | no |
| `HOLE` | the spec breaks its own statement, or a promise is never kept | no |
| `UNNEEDED` | a declared amendment changes nothing | no |

Every broken statement comes with the rules that lead to it, the state reached, and the story in plain words.

## How a model is linked to its spec

The link is written once, in the model, and the spec stays prose.

```
*** @spec reservations spec.md
  *** @stmt R6 @f98e031c a held book is held for a member who still has a reservation
  eq holds("reservations:R6", book(heldFor(MEMBER)) SOUP) = has(reserved(MEMBER), SOUP) .
  *** @skip @e645e441 sending email is outside what the model walks
```

- `@spec <name> <path>` names the spec and where its text is, once per model file.
- `@stmt <id> @<hash> <words>` sits directly above what states the statement. The hash is of the statement's own words (lowercased, letters and digits only, without its list marker and closing links), so the link follows the line when the spec is reordered and breaks when the statement is reworded.
- `@skip @<hash> <why>` leaves a statement out on purpose.
- A writer cites a line number, `@stmt R6 @L12 ...`, and `spec-proof links --fix` replaces it with the hash.

Every list item of the spec is a statement: one with no tag and no skip is reported, so a conversion that leaves part of the spec out does not pass. `spec-proof links --json` prints, per statement, the spec line, the model line, what kind of thing states it (rule, invariant, promise, saying, effect), and the rule labels and operators, which is what a traceability graph stores.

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
