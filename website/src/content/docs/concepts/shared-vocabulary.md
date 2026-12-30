---
title: The shared vocabulary
description: The words a project's specs share, why models need them to disagree, and how the linter keeps them shared.
sidebar:
  order: 10
---

Two specs can contradict each other only when they speak of the same fact or the same subject. If the model of one spec says `run(running)` and the model of another says `job(active)` for the same thing, each is consistent with itself and the check finds nothing between them, whatever the specs say.

So a project keeps the words its specs share in one folder, `specs/vocabulary/`, loaded by every check file after the kernel.

## What is in it

Maude modules that name things and state nothing:

```maude
*** The words every spec of the library shares: its members, the book, and where the book is.
mod LIBRARY-WORDS is
  including SOUP .

  sorts Member Shelf .
  ops Member.anna Member.ben : -> Member [ctor] .
  *** the book stands on the shelf
  op Shelf.onShelf : -> Shelf [ctor] .
  *** the book is with this member
  op lentTo : Member -> Shelf [ctor] .

  *** this person is a member of the library
  op member : Member -> Fact [ctor] .
  *** where the one book is
  op book : Shelf -> Fact [ctor] .
endm
```

`all.maude` in the same folder loads the modules. A spec includes the module whose words it uses. It decides nothing: no `holds`, no saying, no rule, no tag. Specs state; the vocabulary names.

A spec that needs a finer state adds a constructor of the shared sort in its own module, as the reservations spec adds a third place for the book:

```maude
  op heldFor : Member -> Shelf [ctor] .
```

## The register of subjects

Sayings are compared by subject, as written. `GET /jobs/{id}` and `GET /jobs/:id` are two subjects to the check. `subjects.json` in the vocabulary folder spells each one once. Each kind has a pattern that tells which subjects belong to it, and the names it allows:

```json
{
  "routes": { "pattern": "^(GET|POST|PUT|PATCH|DELETE) /", "names": ["GET /jobs", "GET /jobs/{id}", "POST /jobs"] },
  "tools": { "pattern": "^library_", "names": ["library_search"] }
}
```

A subject that matches no pattern is free text and is not judged. A project with an API description can generate the routes from it.

A kind can also name a sort, which closes it: the things of that kind are the constants of that sort, and the vocabulary is the only place that declares them.

```json
{
  "stations": { "sort": "Station", "names": ["enrol", "author"] }
}
```

Each constant of a closed kind says its name once, `eq called(Station.enrol) = "enrol" .`, and the name must be in the register. A constant of a shared sort is written `<Sort>.<value>`, `Member.anna` or `Station.enrol`, so a word of the vocabulary is told by its sort wherever it is used. A spec that declares its own `Station.enrolAt` of that sort is refused, so two specs cannot each keep a word of their own for one station.

## What the linter holds

| Rule | Reported when |
|---|---|
| `vocabulary-states` | a vocabulary file holds a statement, a saying, a rule or a link tag |
| `private-word` | a spec declares an operator or a sort under a name the vocabulary has |
| `unregistered-subject` | a saying names a request, tool or page the register lacks; when only the spelling differs, the message says how the register spells it |
| `unregistered-name` | a constant of a closed kind says a name the register lacks, or says none |
| `private-name` | a spec declares a constant of a closed kind |
| `same-words-apart` | specs in different folders word two terms with the same string |

Give `lint` the vocabulary's files with the models. See [lint rules](/spec-proof/reference/lint-rules/).

## Starting one

For specs that were modelled one at a time, list the names several of them declared separately:

```sh
spec-proof vocabulary specs/*/*.maude
```

It prints every operator name declared in three or more spec folders, most used first, with each declaration. Many are the same thing under one name: those go into the vocabulary. Some are a coincidence of words, and some are bookkeeping that should stay private.

## Growing it

A converter adds a word when its spec speaks of a thing other specs will speak of too. It only adds: changing or removing a word changes what every spec built on it says. See [the convert-spec skill](/spec-proof/reference/convert-spec-skill/).

## Words another repository owns

Some shared words belong to another project: the runs of a workflow engine, the accounts of an identity service. The project does not restate them. It imports the vocabulary of that repository, and its own vocabulary builds on the imported modules. See [imported models](/spec-proof/concepts/imported-models/).
