---
title: The image
description: A container with Node, a pinned Maude and the command.
sidebar:
  order: 7
---

The `Dockerfile` at the root of the repository builds an image for a pipeline station or a machine without Node and Maude.

No image has been published yet. Build it yourself:

```sh
docker build -t spec-proof:local .
```

## What is in it

| Part | Detail |
|---|---|
| Base | `node:22-bookworm-slim` |
| Maude | 3.5.1 for Linux x86_64, downloaded from the Maude releases and checked against a pinned SHA-256 |
| The command | `spec-proof` on the path, built from `src/` |
| The kernel | `/opt/spec-proof/kernel` |
| `MAUDE` | `/opt/maude/maude` |
| User | `node` |
| Working folder | `/work` |
| Entry point | `spec-proof` |

## Run it

Mount the folder that holds your specs at `/work`. What follows the image name are the arguments of [the command](/spec-proof/reference/cli/).

```sh
docker run --rm -v "$PWD":/work spec-proof:local check examples/library/check.maude LIBRARY-CHECK
docker run --rm -v "$PWD":/work spec-proof:local story examples/library/check.maude LIBRARY-CHECK library lending:L3
```

A check file loads the kernel by a relative path. Inside the repository that path points into the mounted folder. For specs in another repository, load the kernel the image carries:

```maude
load /opt/spec-proof/kernel/all.maude
```

`links --fix` writes to the mounted files as the user `node`, so that user must be allowed to write there.

## Build arguments

| Argument | Default |
|---|---|
| `MAUDE_VERSION` | `3.5.1` |
| `MAUDE_SHA256` | the checksum of that release's Linux zip |

## Publishing

`.github/workflows/image.yml` builds the image and pushes it to `ghcr.io/re-cinq/spec-proof:<tag>` when a tag starting with `v` is pushed. No such tag exists yet.
