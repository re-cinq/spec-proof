---
name: convert-spec
description: Convert a spec written in prose into a Maude model on the spec-proof kernel, linked statement by statement to the spec, and check it against the models of the specs it builds on. Use when asked to model, convert or formally check a spec.
---

# Convert a spec into a model

You turn one spec, written as prose, into a small Maude model. A machine then walks every state the model can reach and reports where the spec contradicts an older spec or itself. The value of your work is that the model says what the spec says: no more, no less. A model that is tidy but says something else produces findings nobody can trust.

## What you are given

- `kernel/`: the shared modules. Read `kernel/soup.maude`, `kernel/agreement.maude`, `kernel/screen.maude`, `kernel/service.maude`, `kernel/phrases.maude` and `kernel/promise.maude` before writing. They are short.
- `examples/library/`: a worked example, two specs with their models, the words they share and one check file. Read it whole. Copy its shape.
- `specs/vocabulary/`, when the project has one: the words all its specs share. See "The shared vocabulary".
- `specs/<name>/spec.md`: the spec to convert.
- `specs/<other>/spec.md` and `spec.maude`: the specs yours builds on, already modelled. Read them, never edit them.
- The command `spec-proof`, with `lint`, `links`, `check` and `story`.

## What you write

Two files beside the spec, and nothing else, when the model fits in 200 lines:

- `specs/<name>/spec.maude`: one module named after the spec in capitals (`RESERVATIONS`), no `load` lines.
- `specs/<name>/check.maude`: loads `../../kernel/all.maude`, the shared vocabulary when there is one (`../vocabulary/all.maude`), each spec yours builds on, then `spec.maude`, and holds one module named `<NAME>-CHECK`.

**A longer model is split by the sections of the spec.** No file holds more than 200 lines; the linter refuses it. Cut where the spec cuts, never in the middle of a section:

- One part per section (or a few small sections), named after it: `specs/<name>/pausing.maude` with the module `<NAME>-PAUSING`. Its second line says which sections it answers for: `*** @spec <name> spec.md#FR2`, the first words of the heading, `+` for a space, several separated by commas (`spec.md#FR2,FR3`). Every list item under those headings is tagged or skipped in that part.
- `spec.maude` is then the whole: a module named after the spec that only includes the parts, so a later spec can build on one part or on all of them.
- A part includes only what it uses, from its own spec or an older one. Facts that several parts share go in the part of the section that introduces them.
- `check.maude` loads the parts in the order they lean on each other, then `spec.maude`.
- Give `links` all the parts of the spec in one run. It prints how many statements sit in sections no part claims; for the spec you convert that number must be zero.

**When one part still outgrows 200 lines, move one kind of statement out of it at a time**, into a file named after the part and the kind:

```
specs/pausing/
  spec.md
  spec.maude              the module PAUSING: sorts, facts, helper operators
  spec.rules.maude        the module PAUSING-RULES: only the rl and crl
  spec.statements.maude   PAUSING-STATEMENTS: holds, scenario, promise
  spec.words.maude        PAUSING-WORDS: say, called, described, act, claim
  spec.worlds.maude       PAUSING-WORLDS: only the start equations
  check.maude
```

The four kinds are `rules`, `statements`, `words` and `worlds`, and no others; take only the ones you need. The logic stays in `<part>.maude`, with no kind in its name. The module of a kind file is the part's module name plus the kind in capitals, and it includes the part (`including PAUSING .`). Never name a file `<part>-words.maude` or give it any other suffix: `lint` reports an unknown kind. `check.maude` loads the part, then its kind files. When `specs/` holds many models, `spec-proof index specs` writes an `all.maude` that loads them all; never edit it.

An older spec may already be split this way. Include the part you lean on, not its whole.

Never change `spec.md`, the kernel, or another spec's model. If the spec looks wrong, that is a finding, and the check will show it.

An older spec's statements belong to its model. Never write an equation for an older statement's name in your module (`holds("jobs:J7", ...)`, a saying under `"jobs:J8"`): that changes what the older spec says without anyone having decided it. When you read an older statement's words differently from how its model states them, keep the model as it is and say so in your closing list, with both readings.

## How to work

1. **Read the spec and list its statements.** Every list item is a statement. Give each a short id with a letter and a number, in order (`R1`, `R2`).
2. **Read the shared vocabulary, then the older models.** Note the facts, rules and effect operators they already define. Reuse them. Defining a second fact for something an older spec already has makes the two specs talk past each other, and no contradiction between them can then be found.
3. **Decide what each statement is.** See the table below. Write it, with its tag directly above.
4. **Write the check file.**
5. **Run the tools and fix the model until they pass**, in this order: `lint`, then `links --fix`, then `check`. After any edit to the model, however small, run all three again: the last thing you do before you finish is see all three pass on the files as they are. Under their findings, `lint` and `links` print a block `How to fix this` with a task for an agent: you are that agent, so fix the findings yourself and hand the task to nobody.
6. **Read every finding of the check** and decide what it is, as described under "Reading the check".

## The shared vocabulary

Two specs can contradict each other only when they speak of the same fact or the same subject. A model built on words of its own can never be found wrong by another spec, and it can never find another spec wrong. So a project keeps the words its specs share in one place, `specs/vocabulary/`: Maude modules that name things (sorts, facts, a few helpers) and state nothing, and often `subjects.json`, a register that spells each request, tool and page once. `examples/library/vocabulary/library.maude` is a small one. If the project has no such folder, there is nothing to share yet and this section does not apply.

- **Use its words.** When your spec speaks of something the vocabulary names, include that module and use that fact. Never declare a sort, a fact or an operator under a name the vocabulary has: the linter refuses it. If yours is a different thing, it needs a different name.
- **A finer state is added, not copied.** When a shared fact fits but your spec tells apart a state it lacks, declare one more constructor of the vocabulary's sort in your module, as the reservations spec adds `heldFor` to `Shelf`. Do not make a second fact for the same thing.
- **A missing word goes into the vocabulary.** When your spec speaks of a thing that other specs of the product will plainly speak of too (a kind of record, a role, a job, a page) and the vocabulary lacks it, add it there: one operator with a one-line comment saying what it is, in the file of its area. Only add. Never change or remove what is there, and write no statement, rule or tag in a vocabulary file. What only your own rules need, to notice that something happened, is bookkeeping and stays in your module.
- **Spell a subject as the register does.** A request, a tool or a page is written exactly as `subjects.json` has it. What narrows it (a query, an argument, who asks) goes in the property or in the caller of `answersTo`, never in the subject: `answers("jobs:J4", "GET /jobs", "status when the state is dead", "200")`, not `"GET /jobs?state=dead"` under a new name. When your spec introduces a request, tool or page the register lacks, add its name to the register.
- **A closed kind comes from the vocabulary.** When `subjects.json` binds a kind to a sort, the things of that kind (the stations, say) are constants the vocabulary declares. Use them; never declare a constant of that sort in your own module, and never give one a name the register lacks. When two of your terms need the same words as another spec's (`called`, `described`, `say`), that is a word for the vocabulary.
- **Name a part of a screen as it is already named.** Before you name a part, look for it in the vocabulary and in the older models, and use that name.

Give `lint` the vocabulary's files together with yours, so it can see a word declared twice.

## What a statement becomes

| The statement says | It becomes | Shape |
|---|---|---|
| something can happen | a rule with a label | `rl [member-borrows] : { ... } => { ... } .` |
| what an action does, where a later spec may change it | an effect operator the rule calls, with an `[owise]` equation | `eq lend(MEMBER, book(Shelf.onShelf) SOUP) = book(lentTo(MEMBER)) SOUP [owise] .` |
| something is always true, or never happens | an invariant | `eq holds("lending:L4", SOUP) = ... .` |
| something happens in the end | a promise | `eq promise("reservations:R9") = [] (there(...) -> <> ~ there(...)) .` |
| what a screen shows in some state | a saying | `shows("lending:L5", "<part>", "<property>", "<value>")` |
| a screen part that is not there in some state | a saying | `hides("reservations:R7", "<part>")` |
| a part that sits in another part | a saying | `shows("editor:E2", "<part>", "within", "<container>")` |
| what a button or a request does | a saying, with the label of the rule | `shows("lending:L5", "<part>", "action", "member-borrows")` |
| what a service answers one kind of caller | a saying | `answersTo("guests:G2", "<caller>", "<request>", "<property>", "<value>")` |
| what a service answers in some state | a saying | `answers("lending:L6", "<request>", "<property>", "<value>")` |
| an example ("when X, then Y") | a scenario named after the statement, in `spec.maude` under its tag | `eq scenario("reservations:R10") = ... == ... .` |
| something the model cannot walk (an email is sent, a log line) | left out, with the reason | `*** @skip @L16 sending email is outside what the model walks` |

Skip only what truly cannot be a fact, a rule or a saying. A skipped statement is never checked.

**An example proves nothing about the rest of the model.** A scenario is computed by your own operators on a state you wrote, so it shows what your model does and nothing can break it. Use it for a statement that is an example ("a request filed at step 1 is expired at step 3"). A statement that says what always happens, what never happens, or what something is for ("since nothing else would start that item again") is an invariant or a promise over every state the model reaches, with a scenario beside it if you like. `links` lists the statements stated by an example alone: read that list and ask of each whether the spec meant more.

**A statement that forbids something needs a way to see it happen.** "A member who asks for a free book gets it" can only be broken if being turned away leaves a fact behind. The library example adds `refused(MEMBER)` for this, marked as bookkeeping in a comment. Without such a fact the invariant can never fail and checks nothing.

**When your spec changes what an older spec says**, do not edit the older model. Declare which of your statements does it: `eq amendedBy("lending:L4") = "reservations:R3" .` The check then asks whether the declaration is needed, in one of two ways:

- **The older statement is behaviour.** Override its effect operator with a conditional equation guarded by `not withdrawn("<older>:<id>", SOUP)`, and write an invariant for your own statement. The check leaves your override out and must see your invariant break.
- **The older statement is a saying** (what a screen shows, what a service answers). Your statement's saying gives the same subject another value. The check sees the two disagree, and the declaration settles exactly that pair.

Declare an amendment wherever the spec's words say it changes or replaces something ("instead of", "no longer", "moves to"), and nowhere else. The words decide, not your judgement of the result: when a statement claims to change an older one and you see that it says the same, declare it all the same. The check then reports the declaration as unneeded, which is how the author learns that the claimed change changes nothing; staying silent hides it. If your spec's words claim no change, declare nothing: the check must be allowed to report the break.

**One statement that states two things** (two rules, or a rule and an invariant) gets one tag over all of them, with no blank line in between.

**A part that is hidden.** Every `shows` also says its part is there, so `hides` conflicts with any statement that shows the same part in the same state. Use `hides` when the spec says a part disappears, not a made-up property such as `"hidden"`, which nothing compares.

**An action is said only where the spec offers it.** `"action"` names the rule a button or a request sets off, and the check reports `cannot happen` for every reachable state where it is said and the rule cannot fire. Put it in the same branch as the label or the status of the state that offers it, never in the sayings of every state.

**A caller with an answer of their own.** `answers` speaks for every caller, so it disagrees with an `answersTo` that gives one caller another value. When the spec gives callers different answers, say each with `answersTo`.

**One spelling per request.** Write a request exactly as the older model writes it: no slash at the end, and `GET /jobs/{id}` rather than `GET /jobs/42`. Two spellings are two requests to the check, and the linter reports them.

**One place, said one way.** Before you place a part, look up how the older model says that place. A place the older model fills with `"slot"` is a slot for your part too, written with the same words: `"slot"` conflicts with another part in the same slot, `"within"` never does, so a part put `"within"` a slot hides a clash from the check. The linter reports it. Use `"within"` only for a container no model fills as a slot.

**Several things of one kind on a screen.** A slot holds one element in the whole world. When the page of each job has a toolbar, name the part and the slot per thing (`"toolbar of " + called(JOB)`), or two jobs will conflict with each other.

## Promises

A promise is a formula over propositions, checked on every path from every start.

- `there(fact)` is true when exactly that fact is in the state, and `kept("<spec>:<id>")` when that invariant holds.
- When the fact carries something that varies (a count, a person), declare your own proposition and say when it holds: `op settled : Job -> Prop [ctor] .` with `eq { SOUP } |= settled(JOB) = isSettled(JOB, SOUP) .`
- "In the end X, for good" is `<> [] x`. "Whenever X, later Y" is `[] (x -> <> y)`. Join with `/\` and `\/`, negate with `~`.
- A state where nothing more can happen counts as lasting forever, so `<> [] settled(job)` holds for a job that ends and stays ended.

The model checker assumes nothing about fairness: if any rule can repeat forever, a path exists where the promised thing never happens, and the promise comes back `HOLE`. So before writing a promise, look for rules that can fire without end (select a tab, file again, requeue). If the spec bounds them ("once", "at most twice"), model the bound with a bookkeeping fact. If the spec does not bound them and the promise is only broken by such a loop, the finding is real as far as the spec's words go: leave it.

## Time

A spec that speaks of time ("after 2 steps", "expires") uses the kernel's clock: include `CLOCK`, put `now(0)` in the start soup, and compare against `now(TIME)` in your rules. The clock's own rule `time-passes` moves time forward and stops at `horizon`, which is 6 unless your check module states `eq horizon = 4 .` Keep the horizon just past the longest wait the spec names.

## Tags: the link to the spec

```
*** @spec reservations spec.md
  *** @stmt R6 @L12 a held book is held for a member who still has a reservation
  eq holds("reservations:R6", book(heldFor(MEMBER)) SOUP) = has(reserved(MEMBER), SOUP) .
```

- `*** @spec <name> spec.md` goes on the second line of `spec.maude`, above the module.
- `*** @stmt <id> @L<line> <the statement in a few words>` goes directly above what states it, with no blank line between. `<line>` is the statement's line number in `spec.md`.
- Optional: `links --agree` adds a model stamp, `*** @stmt R6 @f98e031c =3b9a41c7 ...`; `links` then reports `model-changed` when the model under it is edited. Never write one by hand, and never run `--agree` to silence `model-changed` before you have read the model again against the statement.
- A `statement-reworded` problem means the spec's words changed: read the model again against them, then write `@L<line>` again. Only a `statement-removed` tag that models nothing is deleted by `--fix`. Fenced code blocks of the spec are not statements.
- Two statements stated by one block get two tag lines, one under the other.
- Run `spec-proof links --fix specs/<name>/spec.maude`. It replaces each `@L<line>` with a hash of the statement's words. Do not write hashes yourself.
- Every statement name you use, such as `"reservations:R6"`, needs its tag.

## The check file

```
*** What the check of the reservations spec runs: the kernel, the shared words, the specs, where a search starts.
load ../../kernel/all.maude
load ../vocabulary/all.maude
load ../lending/spec.maude
load spec.maude

mod RESERVATIONS-CHECK is
  including RESERVATIONS .
  including STORY .

  vars SOUP : Soup .

  eq checked = "reservations" .
  eq start("library") = member(Member.anna) member(Member.ben) book(Shelf.onShelf) .
  eq said(SOUP) = lendingSaid(SOUP) ;; reservationsSaid(SOUP) .
endm
```

- `checked` is your spec's name.
- `start("<name>")` is a soup the search starts from. Choose the smallest world in which every rule can fire: two of each kind of thing is usually enough, since one cannot show a conflict between two. Add a second start only when one world cannot reach everything.
- `said(SOUP)` joins the sayings of every loaded spec, the older ones included.
- Examples do not go here: each is a `scenario` in `spec.maude`, under the tag of the statement that gives it.
- An operator takes five arguments at most; the linter refuses more. Group what belongs together into one value (`tally(COMMENTS, DEFERRALS)`).
- Keep the world finite. A counter must stop (`upTo`), and a fact that is added twice must collapse (`eq refused(MEMBER) refused(MEMBER) = refused(MEMBER) .`). A rule that adds a fact fires only while the fact is not there: `crl [switch-turned-on] : { SOUP } => { switchOn SOUP } if not has(switchOn, SOUP) .` Without the condition the rule fires again in the state it made, forever. A check that does not end within two minutes is stopped and means the world grows without bound: find the rule that can fire again on its own result.

## Words

Every fact, rule and statement gets a phrase, at the bottom of the module, so a finding can be told as a story:

- `eq say(book(Shelf.onShelf)) = "The book is on the shelf." .` Use `""` for a fact not worth saying.
- `eq unsay(reserved(MEMBER), SOUP) = "..." .` when a fact going away is worth saying ("Ben no longer has a reservation.").
- A number becomes text with `string(COUNT, 10)`.
- `eq act('member-borrows) = "A member borrows the book." .`
- `eq claim("lending:L4") = "the book is on the shelf or with a member, nowhere else." .` Lower case, ends with a full stop: it follows "Broken: lending:L4, ".

## What the linter insists on

- Variables are whole words in capitals, three letters or more: `MEMBER`, `SOUP`, `OTHER`. Never `M` or `S`.
- Rule labels in `lower-case-with-hyphens`, operators in `camelCase` with three letters or more (`jobOne`, `enabled`; never `j1` or `on`), modules in `CAPITALS`.
- A constant is written `<Sort>.<value>`: `Outcome.success`, `Member.anna`. The prefix is the sort's exact name and the value is camelCase starting in lower case. The exceptions are the identity elements such as `none` (named in an `id:` attribute) and the constants of the kernel's `Fact` sort, which keep a plain camelCase name (`doorLocked`). A value that carries data keeps a plain camelCase name too: `pause(Repo.app, Loop.triage)`. Only a constant carries a dot; no other operator has one.
- Two spaces before a statement, four or more before its continuation, lines up to 120 characters.
- Comments start with `*** `. The file's first line is a comment saying what it holds.
- Every `holds("<id>", ...)` has an equation that answers for any soup, usually `eq holds("<id>", SOUP) = true [owise] .`
- No variable declared and unused, nothing written twice.

Run `spec-proof lint --load specs/<name>/check.maude kernel/*.maude specs/vocabulary/*.maude specs/*/spec.maude specs/<name>/check.maude` (leave the vocabulary out when the project has none). Give it all the files in one run: some rules look across files.

## Reading the check

Run `spec-proof check specs/<name>/check.maude <NAME>-CHECK`.

| Verdict | What it means | What you do |
|---|---|---|
| `ok`, `AMENDS`, `needed` | settled | nothing |
| `dead` | a rule fires in no reachable state | the model is wrong or the start is too small: fix it until every rule fires |
| `FAILS` | an example of the spec disagrees with your model | reread the statement; one of the two is modelled wrong |
| `UNNEEDED` | you declared an amendment that changes nothing | remove the declaration, or add the invariant that shows why it is needed |
| `CONFLICT`, `BREAKS`, `HOLE` | the specs disagree, or the spec breaks its own rule | read the story under it, then decide (below) |

For each `CONFLICT`, `BREAKS` and `HOLE`, read the story and compare each step with the spec's words:

- **A step the spec does not allow, or a missing step the spec requires:** your model is wrong. Fix the model.
- **Every step is what the specs say:** the finding is real. Leave it. Do not add a guard, a declaration or a skip to make it disappear. Finding these is the purpose of the work.

Never silence a finding by weakening an invariant, declaring an amendment the spec does not make, or skipping the statement.

A `@skip` says that the model does not cover a statement. When the model covers it and says something else, such as counting from 1 where the spec counts from 0, the model is wrong: fix it. `links` prints every skip with its reason; read that list before you finish.

`check` compares models with each other and never with the code, so a clean report does not say that the model describes the program. When the project tests its code against the model with `testModel` and a test passes only after the test itself is bent (a fact the reader drops, a rule without a function, a clock or a number the test rewrites, a start that avoids the case), that is a finding too. Decide whether the model or the code is wrong and correct that one. `leftOut` is only for what the code does not hold or another program does.

## Done

You are done when all of these hold:

- `lint` reports nothing to fix.
- `links` reports every statement linked, with skips only for what cannot be modelled.
- `check` ends, no rule is `dead`, nothing `FAILS`, nothing is `UNNEEDED`.
- Every remaining `CONFLICT`, `BREAKS` and `HOLE` is one you read and judged real.

End by listing the remaining findings, one line each: the statement, and in plain words why it is real. Then list every older statement whose words you read differently from its model, if any.
