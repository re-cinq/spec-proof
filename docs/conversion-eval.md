# Measuring the conversion skill

Status: the tools, the skill and the three synthetic pairs are built, and every reference model passes the scorer's self-test. No converter has been run yet.

## What is measured

One skill, `convert-spec`: given a spec in prose and the models of the specs it builds on, an agent writes `spec.maude` and `check.maude` on the kernel. The eval answers three questions with numbers:

1. **Does the agent produce a model that passes the tools?** (valid)
2. **Does the model say what the spec says?** (faithful)
3. **Does the same spec give the same result twice?** (stable)

No person and no model judges a run. Every score comes from `spec-proof lint`, `links` and `check`.

## Why a clean model is not enough

A model can load, lint clean, tag every statement and still say nothing true: rules that never fire, statements that hold because nothing can happen. So faithfulness is measured by **planted contradictions**:

- Each spec in the corpus has an original and several **mutants**: the same text with one statement changed so that it contradicts an older spec, itself, a screen or a service.
- The agent converts the original and each mutant, in separate fresh runs. It is never told which one it has.
- A mutant counts as **found** when the check reports a finding (`CONFLICT`, `BREAKS`, `HOLE`, `FAILS`, `UNNEEDED`) on the changed line.
- The original must report only the findings on its known list. Anything else is a **false alarm**.

A finding is matched to a spec line through the link hash, not through names. The agent picks its own statement ids, fact names and rule labels; the hash of the statement's words is the same in every run. This is why the link standard had to exist first.

## The corpus

| Set | Specs | Where it lives | Why |
|---|---|---|---|
| Teaching | library (lending, reservations) | in the repository, shown to the agent | the worked example of the skill; never a task |
| Synthetic | three pairs, each a base spec and one that builds on it: a screen-heavy one (a settings page with tabs), a service one (a queue with retries and a dead-letter), a flow one (an approval with a timeout) | `eval/corpus/` with reference findings | the answers are known because the contradictions are planted |
| Real | Lore's `loop-pause` and `spec-tickets`, with the models of what they build on | outside the repository, a path given to the runner | real prose, real size; the two known holes are known positives |

The real specs stay out of the repository because it may become public.

Per synthetic spec: 5 mutants, one of each of the first five kinds. The settings pair has one more, for a hidden part.

| Kind | Example of the change |
|---|---|
| Flow against an older spec | "a retried job goes back to the head of the queue" where the base says the tail |
| Against itself | two statements of the same spec that cannot both hold |
| Screen | a second element in a slot the base already fills |
| Service | a different status for a request the base already answers |
| Leads nowhere | a link to a tab no spec defines |
| Hidden part (settings pair only) | a part hidden in a state where the base shows it |

A sixth variant per spec checks the other direction: an amendment declared for a statement the spec does not change must come back `UNNEEDED`.

## One run

1. A fresh temporary folder gets the kernel, the built command, the skill, the teaching example, the task spec and the models it builds on. Reference models and mutant lists are not in it.
2. A fresh headless agent is started with the skill and one instruction: convert this spec. It may run `lint`, `links --fix` and `check` as often as it wants. It has a turn limit and a time limit.
3. The runner then scores the folder itself, with its own copy of the tools, and writes one JSON line: gates passed, statements tagged and skipped, findings by spec line, states walked, tokens, minutes, turns.

## Scores

| Score | How it is computed | First target |
|---|---|---|
| Valid | runs where Maude loads with no warning, lint is clean, links are complete, and the check ends within the time limit | 90% |
| Not empty | valid runs where every rule fires in some reachable state and no statement is skipped beyond the spec's allowed list | 90% |
| Found | mutants whose changed line carries a finding, over all mutant runs | 80% |
| False alarms | findings on an original that are not on its known list, per run | under 0.5 |
| Stable | specs whose three runs agree on the verdict of every line | 80% |
| Cost | tokens, minutes and turns per run, median and worst | reported, no target |

The targets are first guesses. They are fixed before stage B and not moved after seeing its numbers.

A false alarm on a real spec is read by a person once. It is either a real hole, which goes on the known list (this is how the two Lore holes were found), or a modelling mistake, which stays a false alarm.

## What has to be built first

None of this spends agent tokens.

- **The skill, version 0:** the conventions, a kernel cheat sheet, the teaching example, and the loop "write, lint, link, check, read the stories, fix the model, not the spec".
- **A dead-rule and skip check** in `spec-proof check`: a rule that fires in no reachable state, and a `@skip` beyond what a reference allows.
- **The three synthetic pairs**, their reference models (to prove each mutant is findable at all), their mutants and known-finding lists.
- **The runner:** makes the folder, starts the agent, scores, appends to a results file, and writes the report as Markdown.
- **A self-test of the scoring:** the reference models, fed through the scorer as if an agent had written them, must score 100% found and zero false alarms. A scorer that fails this is fixed before any agent runs.

## Stages

| Stage | Runs | Purpose |
|---|---|---|
| 0 | 1 | One conversion of one synthetic spec, to learn what a run costs. Every later estimate comes from this number. |
| A | 24 | Two synthetic specs, each as original and 3 mutants, 3 runs each. Shows whether the skill works at all and where it fails. |
| Fix | 0 | Read the failures, change the skill. Each change is rerun on stage A only. |
| B | 78 | The rest: the third synthetic pair and all remaining mutants (60 runs), then the two real specs as original with 2 mutants each (18 runs). |

I do not know what one run costs. The by-hand conversions in the Lore experiment took a few hundred thousand tokens each with the tools in the loop, so stage A is likely several million tokens. Stage 0 replaces that guess with a measurement before the larger spend.

## What is varied

- **Stage A and B:** one model, one skill version, so the numbers describe the skill.
- **After B, only if wanted:** the same corpus on a second model, since the factory's agents do not all run on one vendor. Same runs again, same cost.
- **Skill variants** are compared on stage A's 24 runs, never on the full set, so a prompt change costs 24 runs to judge.

## What this does not measure

- **Whether the reference is right.** For synthetic specs it is, by construction. For real specs the known list starts with two entries and grows by hand.
- **A finding at the right line for the wrong reason.** It counts as found.
- **Specs written as paragraphs.** The corpus uses list items, as Lore's specs do.
- **Whether tickets or tests cut from the model are good.** That is a later eval, on top of a model already trusted.

## Decisions needed

1. **Model for stages 0 to B.** Proposed: Sonnet 5.5, on the subscription through the headless CLI.
2. **Go-ahead for the building work** listed above (no agent tokens).
3. **Go-ahead for stage 0** (one run) once the scorer's self-test passes. Stages A and B are asked for separately, with the measured cost.
