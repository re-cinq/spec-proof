---
title: Install
description: Node 22, Maude 3.5.1, and the command built from source or run in a container.
sidebar:
  order: 2
---

spec-proof is not on npm yet and no image has been published. You build it from the repository, or build the image yourself.

## From source

You need Node 22 or newer and Maude 3.5.1.

```sh
git clone https://github.com/re-cinq/spec-proof.git && cd spec-proof
npm ci && npm run build
```

Download Maude and check what you downloaded. This is the Linux build the project's own CI uses:

```sh
curl -fsSL -o maude.zip https://github.com/maude-lang/Maude/releases/download/Maude3.5.1/Maude-3.5.1-linux-x86_64.zip
echo "72ed1ca87e3b3d0dfc6ee1436baf154bf04c45ff97d521bec040c5e8dfc8f92c  maude.zip" | sha256sum -c -
unzip -q maude.zip -d ~/.local/share/maude-3.5.1
export MAUDE=~/.local/share/maude-3.5.1/maude
```

Builds for other systems are on the [Maude releases page](https://github.com/maude-lang/Maude/releases). The command uses the binary `MAUDE` points at, or `maude` from the path when `MAUDE` is not set.

The command is `node dist/cli.js`. The pages of this site write it as `spec-proof`; to have that name in your shell:

```sh
alias spec-proof="node $PWD/dist/cli.js"
```

Check that it works:

```sh
spec-proof lint --load examples/library/check.maude kernel/*.maude examples/library/check.maude examples/library/*/spec.maude
```

```
13 files, nothing to fix
```

## In a container

The image holds Node, the pinned Maude and the command. See [the image](/spec-proof/reference/image/).

```sh
docker build -t spec-proof:local .
docker run --rm -v "$PWD":/work spec-proof:local check examples/library/check.maude LIBRARY-CHECK
```

## Settings

| Variable | What it does |
|---|---|
| `MAUDE` | The Maude binary. Default: `maude` on the path. |
| `SPEC_PROOF_MAUDE_TIMEOUT_MS` | Stops a Maude run after this many milliseconds. Not set: no limit. A check that does not end usually means the model's world grows without bound. |
