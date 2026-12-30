---
title: Install
description: The npm package, the container image, and the build from source.
sidebar:
  order: 2
---

spec-proof comes as an npm package and as a container image. The package needs [Maude](https://maude.cs.illinois.edu/) on your machine, and the image brings its own.

## From npm

You need **Node 22 or newer** and [Maude](https://maude.cs.illinois.edu/) 3.5.1.

```sh
npm install -g @re-cinq/spec-proof
```

Download [Maude](https://maude.cs.illinois.edu/) and check what you downloaded. This is the Linux build the project's own CI uses:

```sh
curl -fsSL -o maude.zip https://github.com/maude-lang/Maude/releases/download/Maude3.5.1/Maude-3.5.1-linux-x86_64.zip
echo "72ed1ca87e3b3d0dfc6ee1436baf154bf04c45ff97d521bec040c5e8dfc8f92c  maude.zip" | sha256sum -c -
unzip -q maude.zip -d ~/.local/share/maude-3.5.1
export MAUDE=~/.local/share/maude-3.5.1/maude
```

Builds for other systems are on the [Maude releases page](https://github.com/maude-lang/Maude/releases). The command uses the binary `MAUDE` points at, or `maude` from the path when `MAUDE` is not set.

Check that it works:

```sh
spec-proof version
```

The package carries the **kernel**. A **check file** in any folder loads it by name, with `load spec-proof.maude` as its first line, and `spec-proof kernel` prints the folder it is in.

## As a dev dependency, for tests

A project that tests its code against a model installs the package beside its test runner:

```sh
npm install --save-dev @re-cinq/spec-proof
```

The tests import `testModel` from `@re-cinq/spec-proof/vitest`, and they need [Maude](https://maude.cs.illinois.edu/) as above. Where it is missing they are skipped. See [test your code against the model](/spec-proof/tutorials/test-your-code-against-the-model/).

## In a container

The image holds Node, the pinned [Maude](https://maude.cs.illinois.edu/) and the command. See [the image](/spec-proof/reference/image/).

```sh
docker run --rm -v "$PWD":/work ghcr.io/re-cinq/spec-proof:latest check check.maude GATE-CHECK
```

## From source

The examples and the tutorials' models are in the repository, *not* in the package. Clone it to follow the tutorials, or to change spec-proof itself:

```sh
git clone https://github.com/re-cinq/spec-proof.git && cd spec-proof
npm ci && npm run build
alias spec-proof="node $PWD/dist/cli.js"
spec-proof lint --load examples/library/check.maude kernel/*.maude examples/library/check.maude examples/library/vocabulary/*.maude examples/library/*/spec.maude
```

```
14 files, nothing to fix
```

With the npm package installed you can skip the build and the alias, and run `spec-proof` on the cloned examples directly.

## Settings

| Variable | What it does |
|---|---|
| `MAUDE` | The [Maude](https://maude.cs.illinois.edu/) binary. Default: `maude` on the path. |
| `MAUDE_LIB` | Folders where [Maude](https://maude.cs.illinois.edu/) looks for a loaded file, after the folder of the check file. The command puts its own kernel in front of whatever is set. |
| `SPEC_PROOF_MAUDE_TIMEOUT_MS` | Stops a [Maude](https://maude.cs.illinois.edu/) run after this many milliseconds. Not set: no limit. A check that does not end usually means the model's world **grows without bound**. |
