---
title: Glossary
description: The words of spec-proof, one line each.
sidebar:
  order: 12
---

| Word | Meaning |
|---|---|
| **Spec** | A text in prose, one statement per list item. |
| **Statement** | One list item of a spec. Named `"<spec>:<id>"` in a model, such as `"lending:L4"`. |
| **Model** | The mathematical form of a spec, converted from its plain language into [Maude](https://maude.cs.illinois.edu/): `spec.maude`, built on the kernel. |
| **Kernel** | The shared [Maude](https://maude.cs.illinois.edu/) modules in `kernel/`. They name no product. |
| **Fact** | One thing that is true at a moment: `book(Shelf.onShelf)`. |
| **Soup** | A state: facts side by side in braces, in no order. |
| **Rule** | What can happen: a soup of one shape becomes another. Has a label. |
| **Effect** | An operator a rule calls for its outcome, so a later spec can change the outcome. |
| **Invariant** | A statement written with `holds`: true or false of a single state. |
| **Promise** | A statement about what happens in the end, checked on every path. |
| **Saying** | What a statement gives a subject (a screen part, a request) as the value of a property. |
| **Agreement** | The kernel's own statement: no two statements say different things about one subject. |
| **Scenario** | An example a spec gives, true when the model agrees. |
| **Amendment** | A newer statement declared to rewrite an older one, with `amendedBy`. |
| **Bookkeeping** | A fact the spec does not speak of, added so a statement can see something happen. |
| **Check file** | `check.maude`: loads kernel and models, names the checked spec and the starts. |
| **Start** | A named soup a search starts from. |
| **Pass** | One section of the report: scenarios, rules, agreement, holes, amendments, promises. |
| **Judgement** | One line of the report: a verdict about a subject. |
| **Verdict** | `ok`, `AMENDS`, `needed`, `FAILS`, `DEAD`, `CONFLICT`, `BREAKS`, `HOLE`, `UNNEEDED`. |
| **To settle** | A judgement that is not `ok`, `AMENDS` or `needed`. |
| **Story** | The shortest way to a broken statement, told in the model's phrases. |
| **Phrase** | The words for a fact (`say`, `unsay`), a rule (`act`) or a statement (`claim`). |
| **Link** | The tie from a statement's line in the spec to the part of the model that states it. |
| **Tag** | A comment that makes a link: `@spec`, `@stmt`, `@skip`. |
| **Vocabulary** | The words a project's specs share, in `specs/vocabulary/`: modules that name things and state nothing. |
| **Register** | `subjects.json` in the vocabulary: each request, tool and page spelled once. |
| **Drift** | A spec and its model no longer saying the same: a statement reworded, removed or added, a heading renamed, a model edited. |
| **Model stamp** | The hash of the model text under a tag, `=<8 hex digits>`, written by `links --agree`. |
