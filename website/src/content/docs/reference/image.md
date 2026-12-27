---
title: The image
description: A container with Node, a pinned Maude and the command.
sidebar:
  order: 7
---

The image is for a pipeline station or a machine without Node and Maude. Every release pushes it under its version and as `latest`:

```sh
docker pull ghcr.io/re-cinq/spec-proof:v0.1.0
```

The `Dockerfile` at the root of the repository builds the same image from source:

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
docker run --rm -v "$PWD":/work ghcr.io/re-cinq/spec-proof:v0.1.0 check examples/library/check.maude LIBRARY-CHECK
docker run --rm -v "$PWD":/work ghcr.io/re-cinq/spec-proof:v0.1.0 story examples/library/check.maude LIBRARY-CHECK library lending:L3
```

The examples of the repository load the kernel by a relative path, which points into the mounted folder. For specs in another repository, load the kernel the image carries, by name:

```maude
load spec-proof.maude
```

`links --fix` writes to the mounted files as the user `node`, so that user must be allowed to write there.

## Build arguments

| Argument | Default |
|---|---|
| `MAUDE_VERSION` | `3.5.1` |
| `MAUDE_SHA256` | the checksum of that release's Linux zip |

## Publishing

`.github/workflows/release.yml` builds the image and pushes it to `ghcr.io/re-cinq/spec-proof` when a tag starting with `v` is pushed. It carries two tags: the version, such as `v0.1.0`, and `latest`. The image is built for Linux on x86-64 only, because that is the Maude build it downloads.
