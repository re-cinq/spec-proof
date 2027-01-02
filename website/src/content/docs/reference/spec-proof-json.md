---
title: spec-proof.json
description: The four settings of a project, what each one is when it is left out, and how to leave a spec without a model.
sidebar:
  order: 12
---

`spec-proof.json` sits in the root of a repository and holds what the commands cannot work out by themselves. `spec-proof init` writes the first two settings, and keeps the other two as they are when it writes the file again.

```json
{
  "specs": "specs",
  "imports": ["@acme/engine-client"],
  "everySpecModelled": true,
  "notModelled": {
    "specs/notes/": "ideas that nobody has agreed on yet"
  }
}
```

| Setting | Meaning | When it is left out |
|---|---|---|
| `specs` | the folder of the project's models | the file is refused |
| `imports` | the packages the project [imports models](/spec-proof/concepts/imported-models/) from | the file is refused |
| `everySpecModelled` | whether `spec-proof index --check` reports a spec that no model states | `true` |
| `notModelled` | the specs that may stay without a model, each with the reason | none |

A project that imports nothing and keeps the defaults needs no `spec-proof.json`.

## everySpecModelled

`links` reads only the specs that a model names, so a new spec that nobody modelled would pass it unseen. `spec-proof index --check <folder>` therefore reports every spec in the folder that no model states, and exits 1:

```text
specs/mails/spec.md:1  spec-without-model  no model states this spec: write its model, or name the file with a reason under notModelled in spec-proof.json
```

A spec is a Markdown file anywhere in `<folder>`, except a `README.md`, in capitals or not, and everything under `<folder>/imports/` or a `node_modules` folder.

A model states a spec when it names it in its [`@spec` tag](/spec-proof/reference/link-tags/) and some `check.maude` in the folder loads that model, directly or through other files, because a model that no check loads proves nothing. A spec whose model no check loads is reported too, with the name of that model. Only the given folder is read, so give the folder that holds all the models, the one `index` writes its files in, and not the folder of one model.

Set `everySpecModelled` to `false` to turn the report off, for example while a repository with many specs gets its first models.

## notModelled

Each key is the path of a file, or of a folder when it ends with `/`, as seen from the folder of `spec-proof.json`. Each value is the reason, which a reviewer reads in the diff.

An entry that no longer does anything is reported with the rule `not-modelled`, on `spec-proof.json` itself, so the list cannot go stale:

| Message | What to do |
|---|---|
| `notModelled "<path>" gives no reason` | write the reason, since an entry without one leaves nothing out |
| `notModelled "<path>" names no spec` | correct the path, or remove the entry of a spec that is gone |
| `notModelled "<path>" is no longer needed: a model states it` | remove the entry |

An entry outside the folder that `index --check` was given is not judged.
