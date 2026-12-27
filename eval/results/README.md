# Conversion eval: results

What the runs in this folder showed. The design, the scores and their targets are in [docs/conversion-eval.md](../../docs/conversion-eval.md). Every file here is one line of JSON per run; `node dist/eval/cli.js summary <file>` prints its table.

The targets were fixed before stage B and were not moved: valid 90%, not empty 90%, planted contradiction found 80%, false alarms on an original under 0.5 per run, stable 80%.

## Stage A: two pairs, 24 runs a model

The skill as fixed after the first stage A (`stage-a2-*.jsonl`).

| Model | Valid | Found | False alarms per original | Stable | Cost | Minutes per run |
|---|---|---|---|---|---|---|
| Sonnet 5.6 | 24 of 24 | 18 of 18 | 0 | 8 of 8 | $6.70 | 1.0 |
| Sonnet 5.5 | 23 of 24 | 18 of 18 | 0 on originals | 7 of 8 | $6.14 | 1.0 |
| Gemini 4 Hydrogen | 23 of 24 | 18 of 18 | 0 | 8 of 8 | $7.29 | 2.6 |
| Gemini 4 Argon | 22 of 24 | 18 of 18 | 0.17 | 7 of 8 | $5.85 | 4.3 |

Gemini 4 Carbon ran once (stage 0): valid, one false alarm, 15 minutes. It was not taken further.

## Stage B: three pairs, every mutant, 60 runs a model

| | Sonnet 5.6 (`stage-b-sonnet-5-6.jsonl`) | Gemini 4 Hydrogen (`stage-b2-gemini-4-hydrogen.jsonl`) |
|---|---|---|
| Valid | 59 of 60 | 59 of 60 |
| Not empty | 60 of 60 | 59 of 59 |
| Found | 39 of 51 (76%, target missed) | 48 of 51 (94%) |
| False alarms per original | 0 | 0 |
| Stable | 19 of 20 | 20 of 20 |
| Cost | $17.56 | $21.85 |
| Minutes per run, median | 1.2 | 3.0 |

The two columns are not the same exam. Sonnet's 12 misses were four mutants, each missed three times. One was a converter mistake (a part put `"within"` a place the older model fills as a `"slot"`), fixed in the skill and by the lint rule `place-slot-and-within`. Three were mutants whose contradiction held under one reading only; they were reworded. Hydrogen ran after those fixes.

On what is comparable:

| | Sonnet 5.6 | Gemini 4 Hydrogen |
|---|---|---|
| The 16 variants never changed, found | 39 of 39 | 39 of 39 |
| The 4 reworked variants (`stage-b2-sonnet-5-6-four-variants.jsonl`), found | 9 of 12 | 9 of 12 |
| The last one both missed, after the skill required a declaration wherever words claim a change (`stage-b3-claimed-change.jsonl`) | 3 of 3 | 3 of 3 |

## What follows from it

- The converter is Sonnet 5.6 with Gemini 4 Hydrogen as its fallback (`agents/convert-spec.md`): they find the same things, Sonnet at about four fifths of the cost and 2.5 times the speed.
- The answer key was wrong four times and the converter was right. Every miss has to be read before it is counted against the converter.
- The invalid runs are nearly all one thing: a lint finding the converter saw and left.
- These pairs are small synthetic specs. A run on a real spec with a real base is a separate measurement, kept with that project.
