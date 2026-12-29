---
title: Recommended models
description: Which models convert a spec into a mathematical model reliably, what one conversion costs, and how that was measured.
sidebar:
  order: 9
---

The [convert-spec skill](/spec-proof/reference/convert-spec-skill/) runs under any agent tool, so the model behind it is your choice. This page says which models were measured, what each one costs, and which to pick.

## The short answer

| Use | Model | Why |
|---|---|---|
| First choice | Claude Sonnet 5.6 | It met every target on 24 of 24 runs, and it is the fastest of the models measured. |
| On Google's models | Gemini 4 Hydrogen | It found every planted contradiction at about the same cost, and it takes 2.6 times as long. |
| On OpenAI's models | GPT-6.1 Sol | It met every target on 24 of 24 runs at the same cost, and it takes 4 times as long. |
| Lowest cost that still passes | GPT-6.1 Terra | It costs $0.17 a conversion and found everything, and it raised a false alarm on 2 of 6 original specs. |

`agents/convert-spec.md` in the package names the first as the converter and the second as its fallback.

Paying more bought nothing here. Claude Opus 5.6 and GPT-6 Astra cost 2 and 7 times as much as the models above them in their own family and scored no better. Paying much less did cost something: Claude Haiku 5.5, GPT-6 Luna and GPT-Reserve all missed the targets.

## What each model costs

One conversion is one spec turned into `spec.maude` and `check.maude`, with the agent running `lint`, `links` and `check` until they pass. The specs measured have about ten statements each and build on one older spec.

| Model | Cost per 1,000 tokens | Tokens per conversion | Cost per conversion | Highest cost | Minutes per conversion | Slowest run |
|---|---|---|---|---|---|---|
| Claude Sonnet 5.6 | $0.00085 | 322,000 | $0.27 | $0.36 | 1.1 | 1.5 |
| Claude Opus 5.6 | $0.00175 | 317,000 | $0.55 | $0.73 | 1.4 | 1.8 |
| Claude Haiku 5.5 | $0.00005 | 1,035,000 | $0.05 | $0.06 | 3.4 | 4.3 |
| Gemini 4 Hydrogen | $0.00039 | 795,000 | $0.31 | $0.43 | 2.9 | 4.6 |
| GPT-6.1 Sol | $0.00021 | 1,304,000 | $0.27 | $0.33 | 4.8 | 12.6 |
| GPT-6 Astra | $0.00151 | 1,217,000 | $1.84 | $2.37 | 4.5 | 5.8 |
| GPT-6.1 Terra | $0.00008 | 1,973,000 | $0.17 | $0.23 | 5.9 | 8.3 |
| GPT-6 Luna | $0.00002 | 1,990,000 | $0.03 | $0.07 | 11.4 | 22.2 |
| GPT-Reserve | no price listed | 982,000 | no price listed | no price listed | 7.1 | 10.0 |

Each row is the average over 24 conversions, except the two columns that name the highest cost and the slowest run.

- **Cost per 1,000 tokens** is what the 24 conversions cost, divided by the tokens they used. Most tokens of a conversion are read again from the cache at a fraction of the list price, so this number is far below the vendor's price for fresh input.
- **A low price per token is not a low price per conversion.** GPT-6.1 Sol costs a quarter of what Sonnet 5.6 costs per token and uses four times the tokens, so one conversion costs the same with both.
- **The Claude costs** are what the agent tool reported for each run, at list price.
- **The Gemini and GPT costs** are worked out from the tokens of each run and the vendor's list price, because those tools report no price. For GPT the price for requests of up to 272,000 input tokens is used. A longer request costs more and the tool does not say which were, so the true GPT cost can be higher.
- **GPT-Reserve** is not on OpenAI's price list, so it has tokens and no cost.

## How well each model converts

Every model converted the same 8 specs 3 times each: 2 originals and 6 copies with one planted contradiction. The scores are explained under [How the skill is measured](/spec-proof/reference/convert-spec-skill/#how-the-skill-is-measured).

| Model | Valid | Planted contradiction found | False alarms per original | Stable | Meets every target |
|---|---|---|---|---|---|
| Claude Sonnet 5.6 | 24 of 24 | 18 of 18 | 0 | 8 of 8 | yes |
| GPT-6.1 Sol | 24 of 24 | 18 of 18 | 0 | 8 of 8 | yes |
| GPT-6 Astra | 24 of 24 | 18 of 18 | 0 | 7 of 8 | yes |
| GPT-6.1 Terra | 24 of 24 | 18 of 18 | 0.33 | 7 of 8 | yes |
| Claude Opus 5.6 | 23 of 24 | 18 of 18 | 0 | 8 of 8 | yes |
| Gemini 4 Hydrogen | 23 of 24 | 18 of 18 | 0 | 8 of 8 | yes |
| Claude Haiku 5.5 | 20 of 24 | 17 of 18 | 0 | 4 of 8 | no |
| GPT-6 Luna | 8 of 24 | 1 of 18 | 0.5 | 3 of 8 | no |
| GPT-Reserve | 2 of 24 | 1 of 18 | 0 | 6 of 8 | no |

- **Valid** counts the runs whose mathematical model loads, lints clean, links every statement and checks within the time limit. The target is 90%.
- **Found** counts the planted contradictions that the check reported on the changed line. The target is 80%.
- **False alarms** are findings on an original spec that has none. The target is under 0.5 per original.
- **Stable** counts the specs whose three runs agreed on the verdict of every line. The target is 80%.

The six models that pass found *every* planted contradiction. They differ in cost, in time, and in how often the agent stops before its own tools are satisfied. Each of the two invalid runs among them is one line longer than the linter allows, which `spec-proof lint` catches when you judge the result.

Two models went on to a larger set of 20 specs, 60 conversions each, on 27 December 2026. Sonnet 5.6 and Gemini 4 Hydrogen both kept 59 of 60 valid and raised no false alarm. On the 16 specs that stayed the same between the two runs, each found 39 of 39 planted contradictions.

## Models that are not recommended

- **Claude Opus 5.6** passes, at twice the cost of Sonnet 5.6 and with one invalid run where Sonnet had none.
- **GPT-6 Astra** passes, at seven times the cost of GPT-6.1 Sol for the same score.
- **Claude Haiku 5.5** left 4 of 24 runs invalid, missed one planted contradiction, and gave the same verdicts three times on only 4 of 8 specs.
- **GPT-6 Luna** wrote a valid model in 8 of 24 runs and found 1 of 18 planted contradictions. It was also the slowest, at 11 minutes a conversion.
- **GPT-Reserve** wrote a valid model in 2 of 24 runs. Most of its models did not load in Maude.
- **Gemini 4 Argon** and **Claude Sonnet 5.5** were measured on 26 and 27 December 2026 on an earlier state of the skill. Argon left two runs invalid and took up to 10 minutes for one conversion. Sonnet 5.5 left one run invalid, and Sonnet 5.6 is the better pick wherever both are offered.
- **Gemini 4 Carbon** was tried once. That run took 15 minutes and raised a false alarm, so it was not measured further.

GPT-6.2 Sol and GPT-6.3 Astra could not be measured. The agent tool refused both for the kind of account the runs were made with.

## What these numbers do not tell you

- **The specs are small and synthetic.** A real spec with thirty statements and three older specs under it costs more and takes longer. Measure one of your own before you plan a budget.
- **Twenty-four runs is a small sample.** One invalid run moves a score by four points, so 23 of 24 and 24 of 24 are not far apart.
- **The minutes were taken with several models running side by side.** The nine models in the tables ran on 29 December 2026 on the same skill, in up to five lanes at once. A model running alone may be a little faster.
- **Three agent tools were used**, one per vendor, on the same skill and the same instruction. Part of the difference in time and tokens belongs to the tool and not to the model.
- **Prices and models change.** The costs use the list prices of 29 December 2026, and a name that scores well here may behave differently after its vendor updates it.

## Measure a model yourself

The corpus, the scorer and the runner are in the repository. From a clone with [Maude](https://maude.cs.illinois.edu/) installed and the agent tool for your model signed in:

```sh
npm ci && npm run build
eval/stage-a.sh <model> results.jsonl
```

That is 24 conversions, one after the other. It prints the same table as above when it ends. The raw results behind this page are in [`eval/results/`](https://github.com/re-cinq/spec-proof/tree/main/eval/results), one line of JSON per run.
