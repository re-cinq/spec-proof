---
title: Recommended models
description: Which models convert a spec into a mathematical model reliably, what one conversion costs, and how that was measured.
sidebar:
  order: 9
---

The [convert-spec skill](/spec-proof/reference/convert-spec-skill/) runs under any agent tool, so the model behind it is your choice. This page says which models were measured, what each one costs for one conversion, and which to pick.

## The short answer

| Use | Model | Why |
|---|---|---|
| First choice | Claude Sonnet 5.6 | It met every target on 24 of 24 runs, and it is the fastest of the models measured. |
| On Google's models | Gemini 4 Hydrogen | It found every planted contradiction, at about the same price and 2.5 times the time. |
| On OpenAI's models | GPT-6.1 Sol | It met every target on 24 of 24 runs, and it is the slowest and uses the most tokens. |

`agents/convert-spec.md` in the package names the first as the converter and the second as its fallback.

## What one conversion costs

One conversion is one spec turned into `spec.maude` and `check.maude`, with the agent running `lint`, `links` and `check` until they pass. The specs measured have about ten statements each and build on one older spec.

| Model | Average cost | Highest cost | Average tokens | Average minutes | Slowest run |
|---|---|---|---|---|---|
| Claude Sonnet 5.6 | $0.28 | $0.37 | 329,000 | 1.1 | 1.5 |
| Claude Sonnet 5.5 | $0.26 | $0.37 | 293,000 | 1.0 | 1.4 |
| Gemini 4 Hydrogen | $0.30 | $0.43 | 745,000 | 2.6 | 4.0 |
| Gemini 4 Argon | $0.24 | $0.52 | 563,000 | 4.2 | 10.4 |
| GPT-6.1 Sol | not reported | not reported | 1,452,000 | 4.3 | 6.0 |

Each row is the average over 24 conversions. The cost is the price the agent tool itself reported for the run. The tool that runs GPT-6.1 Sol reports tokens and no price, so its cost is left open here and not guessed from a price list. It used 4.4 times the tokens of Sonnet 5.6 for the same work.

On the larger set of 60 conversions, Sonnet 5.6 averaged $0.29 and 1.2 minutes, and Gemini 4 Hydrogen averaged $0.36 and 3.1 minutes.

## How well each model converts

Every model converted the same 8 specs 3 times each: 2 originals and 6 copies with one planted contradiction. The scores are explained under [How the skill is measured](/spec-proof/reference/convert-spec-skill/#how-the-skill-is-measured).

| Model | Valid | Planted contradiction found | False alarms per original | Stable |
|---|---|---|---|---|
| Claude Sonnet 5.6 | 24 of 24 | 18 of 18 | 0 | 8 of 8 |
| GPT-6.1 Sol | 24 of 24 | 18 of 18 | 0 | 8 of 8 |
| Gemini 4 Hydrogen | 23 of 24 | 18 of 18 | 0 | 8 of 8 |
| Claude Sonnet 5.5 | 23 of 24 | 18 of 18 | 0 | 7 of 8 |
| Gemini 4 Argon | 22 of 24 | 18 of 18 | 0.17 | 7 of 8 |

- **Valid** counts the runs whose model loads, lints clean, links every statement and checks within the time limit.
- **Found** counts the planted contradictions that the check reported on the changed line.
- **False alarms** are findings on an original spec that has none.
- **Stable** counts the specs whose three runs agreed on the verdict of every line.

Every model found *every* planted contradiction. They differ in how often the agent stops before its own tools are satisfied. Nearly every invalid run is a lint finding the agent saw and left, which `spec-proof lint` catches when you judge the result.

Two models went on to the full set of 20 specs, 60 conversions each. Both kept 59 of 60 valid and raised no false alarm. On the 16 specs that stayed the same between the two runs, each found 39 of 39 planted contradictions.

## Models that are not recommended

- **Gemini 4 Argon** left two runs invalid, raised a false alarm on an original, and took up to 10 minutes for one conversion.
- **Gemini 4 Carbon** was tried once. That run took 15 minutes and raised a false alarm, so it was not measured further.
- **Claude Sonnet 5.5** works, and Sonnet 5.6 is the better pick wherever both are offered.

## What these numbers do not tell you

- **The specs are small and synthetic.** A real spec with thirty statements and three older specs under it costs more and takes longer. Measure one of your own before you plan a budget.
- **The runs were not all taken on the same day.** The four Claude and Gemini rows ran on 26 and 27 December 2026. GPT-6.1 Sol ran on 28 December 2026, after small additions to the skill and the linter. Its row is close to the others, and it is *not* the identical exam.
- **Twenty-four runs is a small sample.** One invalid run moves a score by four points, so 23 of 24 and 24 of 24 are not far apart.
- **Three agent tools were used**, one per vendor, on the same skill and the same instruction. Part of the difference in time and tokens belongs to the tool and not to the model.
- **Models change.** A name that scores well here may behave differently after its vendor updates it.

## Measure a model yourself

The corpus, the scorer and the runner are in the repository. From a clone with [Maude](https://maude.cs.illinois.edu/) installed and the agent tool for your model signed in:

```sh
npm ci && npm run build
eval/stage-a.sh <model> results.jsonl
```

That is 24 conversions, one after the other. It prints the same table as above when it ends. The raw results behind this page are in [`eval/results/`](https://github.com/re-cinq/spec-proof/tree/main/eval/results), one line of JSON per run.
