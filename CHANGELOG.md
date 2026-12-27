# Changelog

## Unreleased

- `links` ignores fenced code blocks of a spec: their lines are no headings, statements or link targets.
- `links` says what kind of drift a broken tag is: `statement-reworded` (replaces `stale-link`; never fixed) or `statement-removed`. `--fix` deletes the tag of a removed statement when nothing it covers is a rule or an operator, and follows a renamed heading when one unclaimed heading holds all the statements a part links.
- A `@stmt` tag may carry a model stamp, `=<8 hex>`. `links` reports `model-changed` when the model under it differs; `links --agree` writes it; `--fix` never does.

## 0.1.1

The same command and kernel as 0.1.0, published again so that the package page on npm shows the README. Version 0.1.0 was published by hand and its page came out without one.

This is also the first version the release workflow publishes to npm by its own identity, without a token.

## 0.1.0

The first release. It is published as the npm package `@re-cinq/spec-proof` and as the image `ghcr.io/re-cinq/spec-proof`.

### The command

- `check` judges one spec's model against the specs it builds on, in six passes: scenarios, rules, agreement, holes, amendments and promises. `--json` prints the report as data.
- `story` tells the shortest way to a broken statement in plain words.
- `links` ties every statement of a spec to the part of the model that states it, by a hash of its words. `--fix` stamps the hashes.
- `lint` checks format, names, duplicates, phrases and requests, and with `--load` every warning Maude prints.
- `kernel` prints the folder of the installed kernel, and `version` prints the version.

### The kernel

- Facts in a soup, rules, statements that hold in every state, promises about what happens in the end, and amendments of an older spec.
- Sayings about screens and services: `shows`, `hides`, `answers` and `answersTo`, with the properties `slot`, `link`, `redirect`, `within` and `action`.
- Four kinds of conflict between sayings: `two values`, `taken twice`, `leads nowhere` and `cannot happen`.
- A check file in any folder loads the kernel with `load spec-proof.maude`.

### Also in the box

- The `convert-spec` skill, which an agent follows to turn a spec in prose into a model.
- The documentation at https://re-cinq.github.io/spec-proof/.
- The image is signed with cosign and carries an SBOM and build provenance. The npm package carries npm provenance.

### Known limits

- Maude is not part of the npm package. Install Maude 3.5.1 yourself, or use the image.
- The image is built for Linux on x86-64 only.
- Generating tests from a model is not built.
