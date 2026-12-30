---
title: The image
description: A container with Node, a pinned Maude and the command.
sidebar:
  order: 7
---

The image is for a pipeline station or a machine without Node and [Maude](https://maude.cs.illinois.edu/). Every release pushes it under its version and as `latest`:

```sh
docker pull ghcr.io/re-cinq/spec-proof:v0.3.0
```

The `Dockerfile` at the root of the repository builds the *same* image from source:

```sh
docker build -t spec-proof:local .
```

## What is in it

| Part | Detail |
|---|---|
| Base | `node:22-bookworm-slim` |
| [Maude](https://maude.cs.illinois.edu/) | 3.5.1 for Linux x86_64, downloaded from the [Maude releases](https://github.com/maude-lang/Maude/releases) and checked against a pinned SHA-256 |
| The command | `spec-proof` on the path, built from `src/` |
| The kernel | `/opt/spec-proof/kernel` |
| The skill | `/opt/spec-proof/skills/convert-spec/SKILL.md`, what a converter follows to turn a spec into a mathematical model |
| The agent file | `/opt/spec-proof/agents/convert-spec.md`, the converter as an agent: model, fallback, time limit, prompt |
| The worked example | `/opt/spec-proof/examples/library`, which the skill tells the converter to read |
| `MAUDE` | `/opt/maude/maude` |
| User | `node` |
| Working folder | `/work` |
| Entry point | `spec-proof` |

## Run it

Mount the folder that holds your specs at `/work`. What follows the image name are the arguments of [the command](/spec-proof/reference/cli/).

```sh
docker run --rm -v "$PWD":/work ghcr.io/re-cinq/spec-proof:v0.3.0 check examples/library/check.maude LIBRARY-CHECK
docker run --rm -v "$PWD":/work ghcr.io/re-cinq/spec-proof:v0.3.0 story examples/library/check.maude LIBRARY-CHECK library lending:L3
```

The examples of the repository load the kernel by a relative path, which points into the mounted folder. For specs in another repository, load the kernel the image carries, **by name**:

```maude
load spec-proof.maude
```

## Convert a spec in it

The skill reads the kernel, itself and the worked example by paths relative to the folder the converter works in. A station that runs a converter in this image lays them out first, beside the specs, and asks for the instruction:

```sh
spec-proof workspace .
spec-proof prompt gate
```

The image carries **no model client** and is tied to none: the station brings its own agent, of any vendor, and gives it the printed instruction. `agents/convert-spec.md` is that converter as an agent file for pipelines that read one. See [the convert-spec skill](/spec-proof/reference/convert-spec-skill/).

`links --fix` writes to the mounted files as the user `node`, so that user **must be allowed to write** there.

## Build arguments

| Argument | Default |
|---|---|
| `MAUDE_VERSION` | `3.5.1` |
| `MAUDE_SHA256` | the checksum of that release's Linux zip |

## Publishing

`.github/workflows/release.yml` builds the image and pushes it to `ghcr.io/re-cinq/spec-proof` when a tag starting with `v` is pushed. It carries two tags: the version, such as `v0.1.2`, and `latest`. The image is built for **Linux on x86-64 only**, because that is the [Maude](https://maude.cs.illinois.edu/) build it downloads.

## Check what you pulled

Every released image is signed with [cosign](https://docs.sigstore.dev/cosign/system_config/installation/), using the identity of the release workflow and no stored key. It also carries a list of what is in it (an SPDX SBOM) and a record of how it was built (SLSA provenance).

```sh
cosign verify ghcr.io/re-cinq/spec-proof:v0.3.0 \
  --certificate-identity-regexp '^https://github.com/re-cinq/spec-proof/\.github/workflows/release\.yml@refs/tags/v' \
  --certificate-oidc-issuer https://token.actions.githubusercontent.com
```

The command fails when the image was not built by that workflow on a version tag. An image built from the `Dockerfile` on your own machine, or released with `scripts/release.sh`, is **not signed**.
