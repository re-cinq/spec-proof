---
title: The convert-spec skill
description: The instructions an agent follows to turn a spec in prose into a mathematical model, and how they are measured.
sidebar:
  order: 8
---

Writing a model by hand is how you learn the tool. For a real set of specs, **an agent writes the models** and the check tells whether they hold up. `skills/convert-spec/SKILL.md` is what that agent reads.

## What the agent is given

- `kernel/`, to read before writing.
- `examples/library/`, the worked example whose shape it copies.
- `specs/vocabulary/`, the words the project's specs share, when it has one. See [the shared vocabulary](/spec-proof/concepts/shared-vocabulary/).
- `specs/<name>/spec.md`, the spec to convert.
- The specs it builds on, with their models, which it may read and *never* edit.
- The command `spec-proof`.

## Run it with any agent tool

The skill is a Markdown file read by path, and the instruction is plain text. Nothing in either belongs to one vendor's tool, so a converter is **any agent** that can read and write files in a folder and run the command `spec-proof`:

```sh
mkdir -p work/specs/gate && cp specs/gate/spec.md work/specs/gate/
spec-proof workspace work
cd work && your-agent "$(spec-proof prompt gate)"
```

Copy the models of the specs it builds on into `work/specs/` too. Then judge what the agent wrote with `lint`, `links` and `check`, and keep it *only* when they run.

The agent needs **three abilities and no more**: read files, write files inside the folder, and run `spec-proof`. Keep it from starting other agents, whose cost and context the run would not show.

`agents/convert-spec.md` is the same converter written as an agent file for one kind of pipeline: the model that was measured, its fallback, a time limit, and the prompt with `{spec}` for the spec's name. A pipeline with another format takes the prompt from `spec-proof prompt` and sets the rest in its own way. The measurements were taken with three different agent tools on the same skill and prompt.

## What it writes

Two files beside the spec, and nothing else:

| File | Holds |
|---|---|
| `specs/<name>/spec.maude` | one module named after the spec, no `load` lines |
| `specs/<name>/check.maude` | the loads and one module named `<NAME>-CHECK` |

It never changes `spec.md`, the kernel or another spec's model. A spec that looks wrong is **a finding**, and the check will show it.

## How it works

1. Read the spec and list its statements.
2. Read the older models and reuse their facts, rules and effects.
3. Decide what each statement is: a rule, an effect, an invariant, a promise, a saying, a scenario, or a skip with a reason.
4. Write the check file.
5. Run `lint`, then `links --fix`, then `check`, and fix the model until they pass.
6. Read every finding and judge it: a step the spec does not allow means the model is wrong; every step as the specs say means the finding is real and stays.

## Fixing what lint and links report

The same skill repairs a model that exists. When `lint` or `links` reports findings that no command can settle, it prints the task to give an agent: read the skill, fix everything the command reports, and run the command again until nothing is left. See [how to fix this](/spec-proof/reference/cli/#how-to-fix-this).

## When it is done

- `lint` reports nothing to fix.
- `links` reports every statement linked, with skips only for what cannot be modelled.
- `check` ends, no rule is `DEAD`, nothing `FAILS`, nothing is `UNNEEDED`.
- Every remaining `CONFLICT`, `BREAKS` and `HOLE` is one the agent read and judged real.

None of this looks at the code. When the project [tests its code against the model](/spec-proof/tutorials/test-your-code-against-the-model/) and a test passes only after the test itself was bent, the skill treats that as a finding: the model or the code is wrong, and that one is corrected.

It ends by listing the remaining findings, one line each, with the reason each is real.

## How the skill is measured

A model can load, lint clean, tag every statement and still say nothing true. So the skill is measured with **planted contradictions**: each spec of a small corpus exists as an original and as several copies with one statement changed so that it contradicts something. The agent converts each without being told which it has, and a planted contradiction counts as found when the check reports a finding on the changed line.

The corpus is in `eval/corpus/`, the scorer in `src/eval/`, and the method with its scores and stages in [docs/conversion-eval.md](https://github.com/re-cinq/spec-proof/blob/main/docs/conversion-eval.md). Which models passed, and what one conversion costs with each, is on [Recommended models](/spec-proof/reference/recommended-models/).
