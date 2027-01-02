---
title: Imported models
description: How a project proves against the models another repository keeps, at the version it has installed.
sidebar:
  order: 10.5
---

A project often speaks of a thing another project owns. A platform that runs its work on a workflow engine speaks of the engine's runs in most of its specs. If the platform writes its own model of a run, nothing checks that model against the engine, and no proof can find a place where the platform contradicts what the engine promises.

So the models stay where the thing is built. The engine's repository holds the engine's words, statements and rules, and checks them there. The platform imports them and proves against them.

## What the project says

A project says once which packages it imports models from, in `spec-proof.json` at its root:

```json
{ "specs": "specs", "imports": ["@acme/engine-client"] }
```

`specs` is the folder of the project's own models. An entry of `imports` is the name of a dependency the project already has. The project writes no address and no version, because its package manager already knows both.

`spec-proof init` writes this file on its first run. See [the command](/spec-proof/reference/cli/#init) and [every setting of the file](/spec-proof/reference/spec-proof-json/).

## Where the address and the version come from

An installed npm package carries its own `package.json`, which holds its version and the address of its repository. spec-proof reads the two values from `node_modules`:

| Value read | Becomes |
|---|---|
| `repository.url` | the git address |
| `version` | the git tag, `v` followed by the version |

The version is written in one place, the project's `package.json`. When the project moves to a newer release of the dependency, its proofs move to the models of that release.

A dependency that no package manager file names is written as its address and a tag or commit: `"https://example.org/acme/engine.git#v1.4.0"`. This is how a project in any language imports models, since the models travel by git.

## What a repository shares

A repository shares its models through one file, `exports.maude`, in its specs folder. It loads the vocabulary and every part its check files load, and none of its starting worlds: an importer builds worlds of its own. `spec-proof index` writes the file beside `all.maude`, and lint reports it with `stale-index` when the models changed.

A repository with no `exports.maude` shares nothing.

## What `init` puts in the project

`spec-proof init` fetches each import with git at its tag and copies what its `exports.maude` loads into `imports/` in the specs folder, each file at the path it has in its repository:

```
specs/
  vocabulary/
  imports/
    .gitignore              holds "*": the copies are never committed
    all.maude               loads every import, each after those it builds on
    engine/
      import.json           the address, the tag and the commit of this copy
      specs/exports.maude
      specs/vocabulary/
      specs/runs/spec.maude
  billing/
    check.maude
```

The copy is named after the repository, so two packages of one repository give one copy. A file the export file does not load, such as a test fixture, is not copied, and an export file that loads a file outside its own repository, or through a link, is refused.

`init` is the only command that uses the network.

## Using an import

A check file loads the imports with one line, after the kernel:

```maude
load spec-proof.maude
load ../imports/all.maude
load ../vocabulary/all.maude
load spec.maude
```

A model then builds on an imported module the way it builds on an older spec of its own project, with `including`. Loading a file brings nothing into a proof by itself: a rule or a statement acts only in a module that includes its module. The check judges the same way: an example, a statement or a promise of a module the check module does not include is left out of the report, so a project can load everything a repository shares and build on one part of it.

The check judges every statement of every file the check file loads. An imported statement that the project's rules break is reported as `BREAKS`, or as `AMENDS` when the project declares the amendment. See [amendments](/spec-proof/concepts/amendments/).

## One vocabulary

The project's vocabulary and the imported ones are read as one:

- The project's vocabulary includes the imported modules and adds constructors to their sorts.
- The registers of subjects are joined. A kind has the names of every register, so a saying may name a route only the import registers. Two registers that give one kind a different pattern or sort are refused.
- A word the import declares is a shared word. A spec of the project that declares it again is reported with `private-word`.

Lint reads the imported files to know their words, and reports nothing located in them. Their own repository lints them.

Two imports can clash with each other, for example when both label a rule alike. No file of the project is at fault, so lint reports it with `import-clash` on `spec-proof.json`, and names the file and the line of the import.

## Imports of imports

A copy holds the `spec-proof.json` of its repository. `init` reads it and fetches those imports too, until nothing new appears.

Every repository is copied once. The project where `init` runs decides the version: an entry of an import is looked up in the project's own installed packages, so the project proves against the version it runs. An entry that cannot be found there is refused by name: the project installs that package, since it runs on it. Two entries that ask for one repository at two versions are refused, and so are models that import each other.

A file of an import never loads another import by path, because that path is different once its repository is itself a copy. The generated `imports/all.maude` does the loading, in order.

## A copy of another version

`check`, `lint`, `steps` and `testModel` compare each copy with what the project asks for now. After a dependency moved to a new version they refuse to run:

```
engine is fetched at v1.4.0, the project asks for v1.5.0: run spec-proof init
```

Nothing is proven against the models of a version the project no longer runs. They refuse in the same way when a copy is still there of something the project no longer imports.
