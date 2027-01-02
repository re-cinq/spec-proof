# Changelog

## Unreleased

## 0.6.0

- Breaking for a project that runs `spec-proof index --check`: it also reports `spec-without-model`, and exits 1, for each Markdown file in the given folder, however deep, that no model states, or that only a model no `check.maude` loads states. Before, a new spec that nobody modelled passed every command. `README.md` files and everything under `imports/` or a `node_modules` folder are left alone.
- New settings in `spec-proof.json`: `"everySpecModelled": false` turns this report off, and `"notModelled": { "<file or folder/>": "<reason>" }` leaves out single specs. An entry with no reason, one that names no spec, and one whose specs all have a model are reported as `not-modelled`.
- `init` keeps the settings it does not know when it writes `spec-proof.json` again. Before, it kept only `specs` and `imports`.

## 0.5.1

- A reason in `leftOut.forbiddenCalls` fails when the code refuses every one of those calls, since the model and the code then agree. To find out, `testModel` now makes the calls it only counted before, until one of them changes the state. The entry is still one skipped test while the code lets a call through.
- `testModel` takes another path to a step when the shortest one needs a rule without a function. Before, such a step was skipped although the functions in the table could reach it, so a wrong function could pass.
- `replayed` counts the constructors of a sort declared below `Fact` as facts, and a reader may return one that the model never reaches. Before, such a fact was missing from the report without a word.
- `replayed` stops, with the file and the line, at two statements on one line and at a membership that makes a term a `Fact`. Before, it missed the second statement and the fact without a word.

## 0.5.0

- Breaking for existing test files: `testModel` fails on what it does not compare until the test says why. A fact the reader never returns, in any start, and a rule that fires and has no function in the table were a skipped test and a todo before. The new option `leftOut: { facts, rules, forbiddenCalls }` names each with its reason, which the run shows. An entry without a reason, with an unknown name, or that is no longer needed fails, and so does a reader that returns a fact after some starts only.
- Breaking: `forbiddenSteps: false` is no longer read. Name the rules in `leftOut.forbiddenCalls`, each with its reason.
- Breaking: with `SPEC_PROOF_REQUIRED=1` a test that reaches `notWrittenYet()` fails in place of being skipped.
- The steps whose path needs a rule without a function are one skipped test per rule that says how many there are, in place of one todo each.
- The reader of `testModel` may return a fact that the model declares and never reaches, which stands for what must never happen. Every step then expects it to be empty. Before, such a key was refused as no fact of the model.
- `spec-proof mutants` switches the checks of `leftOut` off, so that a mutant counts as killed only when a test of the code noticed it.
- New command `spec-proof replayed [--json] <model.maude>... -- <test command...>` runs the tests once and lists the rules no `testModel` call replays and the facts none compares, when no test says why, and every reason given in `leftOut`. It exits 1 when a rule or a fact is neither covered nor explained.
- `links` lists every `@skip` with its statement and its reason, and when there is nothing to fix its last line counts them. `--json` has them in `leftOut`.
- The convert-spec skill says that a skip is for what the model does not cover, and that a test which passes only after it was bent is a finding.

## 0.4.4

- The hash of a statement leaves out every group of links that closes it: groups followed by a full stop, several groups in a row, labels that hold brackets, and words between the links. Before, only one plain group at the very end was left out, so a tag broke when a test moved to another line and the link to it was updated.
- The hash of such a statement changes with this version. `links` reports a tag or a skip that cites the old one as `outdated-hash`, and `links --fix` writes the new one. Run it once after the upgrade. An old hash is replaced only when it covered every word that counts now: the text of a broken link, which was left out before, goes to a person. A tag whose links had changed already is still reported as reworded or removed, and with `--since` the old hash is found in the spec at that commit.

## 0.4.3

- Every command that asks Maude refuses a run in which Maude stopped with a failure, such as an equation that never stops unfolding and runs out of stack. Before, `check` reported `walked <start>: 0 states`, `ok` for every statement and "nothing to settle" for a model Maude never searched.

## 0.4.2

- `check` judges only what the check module includes. An example, a statement, an amendment or a promise of a module that a loaded file declares and the check module does not include, directly or through another module, is left out. Before, a project that loaded everything another repository shares and built on one part of it got `FAILS` for the examples and promises of the other parts.

## 0.4.1

- `spec-proof mutants` refuses a model that loads one of its own files by a full path, directly or through another file. A changed copy would still have loaded the unchanged file, and the mutant would have read as equivalent.
- `spec-proof mutants` works on a model whose files are read-only: the copy it changes is writable.

## 0.4.0

- New: imported models. A project proves against the models another repository keeps. `spec-proof.json` in the root names the packages it imports models from, and the git address and the version of each are read from the installed package, so no version is written twice. An entry may also be `<git address>#<ref>`, for a project in any language.
- New command `spec-proof init [<package>...]`. The first run sets the project up and asks which dependencies to import models from; every later run fetches the imports again. It copies what each repository shares to `<specs>/imports/`, which git ignores, follows the imports of the imports, and writes `<specs>/imports/all.maude` for a check file to load.
- `spec-proof index` also writes `exports.maude`, the file through which a repository shares its models: everything its check files load, without the check files and the starting worlds.
- Breaking for a project with a generated `all.maude`: `stale-index` reports the missing `exports.maude` until `spec-proof index` or `lint --fix` writes it.
- `check`, `lint`, `steps` and `testModel` refuse to run on a copy of another version than the project asks for now.
- Lint reads the imported files without judging them, joins their registers of subjects with the project's, and has a new rule, `import-clash`.
- `import-clash` is also reported on `spec-proof.json` for two imports that clash with each other.
- A `load` whose path holds a space is followed when it is written the way Maude reads it, in quotes or with the space escaped, and `index` and `init` write such a path in quotes. Before, such a load was left out without a word.
- `stepsOf` and `testModel` read a model again after `spec-proof init` fetched other commits, in a process that stays alive across the fetch.
- `spec-proof mutants` changes no imported file: a mutant is a change to the project's own model, and `--only` refuses a file under `<specs>/imports/`.
- The website has a concept page, `concepts/imported-models`, and a tutorial, `tutorials/use-the-models-of-another-repository`.

## 0.3.0

- `lint` and `links` end with a block `How to fix this` when they report something to fix. It names the command with `--fix` for what needs no judgement, and for the rest it prints the task to give an agent with the convert-spec skill. The summary line `<n> to fix` is no longer the last line of the output.
- `testModel` skips a step when the reader returns none of the facts the step changes. Such a step passed whatever the code did. The skipped test names the facts to return.
- `testModel` tries a forbidden call with every constant the model declares for the sort of a variable, not only with the values some step uses. A function that acts on a value the model never allows, such as the one week no rule writes, now fails.
- Breaking for existing test files: both changes can turn a passing suite into one with failures or skipped tests.
- New option `requests` in the first argument of `testModel`: the names of the facts that stand for somebody asking. A forbidden call of a rule that waits for a request is tried only where the request holds, and the calls left out are counted in one skipped test per rule. A name that is no fact of the model is a failing test.
- `stepsOf` and `spec-proof steps --json` return for each rule `declared`, the constants of each variable's sort, and `left`, the left-hand side of the rule.
- `spec-proof steps` prints a block `never reached` when the model has rules that never fire or declared values no step gives a variable.
- New command `spec-proof mutants [--json] [--only <file.maude>] [--limit <n>] <check.maude> <CHECK-MODULE> -- <test command...>` shows which parts of a model your tests do not depend on. It changes the model one small place at a time (a rule removed, a guard dropped, a condition negated, the branches of an `if` swapped), runs your tests on each changed copy and lists the changes they did not notice. It exits 1 when there is one.
- A mutant Maude does not finish, because its states grow without bound, is reported as `unbounded` and listed as not tested. Maude gets ten times as long for a mutant as for the unchanged model, and at least ten seconds.
- `testModel` reads the model from another folder when `SPEC_PROOF_MODEL_FROM` and `SPEC_PROOF_MODEL_TO` are set, which is how `mutants` puts a changed copy under your tests.

## 0.2.0

- `testModel` now tries what the model forbids. In every state the model reaches, each rule is called with every combination of the values its variables take anywhere in the model, counting only the variables the function takes, and where that call is no step of the model the code must leave the state as it was. The function may throw or return; only the state counts. A function that lets the call through fails with a message that shows the facts before and after the call. These tests are named `refuses <call> after <path>`.
- Breaking for existing test files: a suite that passes with 0.1.9 fails where a function acts on a call the model forbids. Fix the function, or pass `forbiddenSteps: false` in the first argument to leave these tests out for one model.
- When one function stands for two rules, put the same reference in both entries of the table: a call that one of the rules allows is then not tried as forbidden.
- `stepsOf` and `spec-proof steps --json` return `states`: every reached state with the shortest way to it and the calls that are steps from it.
- The functions of the tutorial's `library.ts` refuse the calls the model forbids. Before, 164 of them went through.

## 0.1.9

- New: `testModel`, to test real JavaScript functions against a model in the project's own Vitest run. A test file gives a table from names of the model (rule labels, operators, and `start`) to references of the project's functions, and one function that reads the state. Every step the model allows becomes one test: the functions on the shortest way to it are called with the values the model's variables stood for, matched to parameters by name, and the state the code is in is compared with the state the model expects. Import it from `@re-cinq/spec-proof/vitest`.
- Maude is called while the tests run, so nothing generated is committed. Where Maude is missing the tests are skipped, and `SPEC_PROOF_REQUIRED=1` turns that into a failure for a pipeline.
- New command `spec-proof steps [--json] <check.maude> <CHECK-MODULE>` lists the rules with their variables, the operators, the facts and every step.
- New command `spec-proof test-file [--out <file>] <check.maude> <CHECK-MODULE>` writes the boilerplate test file for a model, with `notWrittenYet()` in every place to fill in.
- The package has entry points now: `@re-cinq/spec-proof` exports `stepsOf` and its types, and `@re-cinq/spec-proof/vitest` exports `testModel` and `notWrittenYet`. Vitest 3 or newer is an optional peer dependency. A deep import of a file under `dist/` no longer resolves.
- The website has a tutorial, `tutorials/test-your-code-against-the-model`, and a reference page, `reference/test-model`, with every message a test can print.

## 0.1.8

- Docs only: a new concept page, `concepts/parts-and-file-kinds`, walks through cutting a model into parts and a part by kind, and the check-file and conventions pages point to it. The example of a words file on the conventions page states a phrase of a rule.

## 0.1.7

- File kinds. A part may move its statements of one kind into `<part>.rules.maude`, `<part>.statements.maude`, `<part>.words.maude` or `<part>.worlds.maude`; the logic stays in `<part>.maude`, which has no kind in its name. Three new lint rules enforce it: `file-kind` (the kind is one of the four), `kind-content` (a kind file holds only its kind, and some of it) and `kind-partner` (the part exists, the kind file's module is `<PART-MODULE>-<KIND>` and includes the part, and no statement of a kind stays in the part once its kind file exists).
- Breaking for existing models: a file with an unknown second extension, `x.stuff.maude`, is now a `file-kind` finding.
- New command `spec-proof index [--check] <folder>` writes `all.maude`, which loads the `check.maude` of every child folder, a model after the models it loads. New rule `stale-index` reports a generated `all.maude` that is out of date; `spec-proof lint --fix` rewrites such a file and creates none. A hand-written `all.maude` is never touched.
- The `convert-spec` skill teaches the file kinds, and the website has a page, `reference/conventions`, that holds every convention a model follows.

## 0.1.6

- New lint rule `constant-name`: a constructor constant is named after its sort, `<Sort>.<value>` (`Outcome.success`, `Member.anna`), with a camelCase value starting in lower case. Identity elements such as `none` and constants of the kernel's sort `Fact` keep a plain name. Any other operator whose name is a word with a dot in it is reported too.
- Breaking for existing models: `lint` now reports every constant not named so. Rename the constants, with every use, before upgrading a pipeline that fails on findings.
- Names with a dot are read as one name by the other rules: `unused-variable` no longer takes `ABC` as used inside `ABC.zed`, and the shared-vocabulary and duplicate rules compare the whole name.
- The examples, the tutorials and the `convert-spec` skill spell their constants this way.

## 0.1.5

- `check` drives its rule pass and its agreement pass with Maude's built-in `search`. The rule pass reads the rules on the arcs of the search graph, from a temporary file line by line; the agreement pass searches for the states whose sayings conflict. Verdicts, their order and the report are unchanged: 78 models gave the same report before and after. Checking those models took 84 minutes before and 45 after, and one of 149,000 states went from 17 minutes to under 4. Most of what is left is the search for holes, which asks every statement in every state.
- `conflictsIn` is memoised, since the same sayings repeat across most states.
- The kernel adds `conflictsAt` and drops `conflictsReached`, `gathered`, `deadRules`, `unfired` and `stillDead`.

## 0.1.4

- A kind of `subjects.json` may name a `sort`, which closes it: `unregistered-name` reports a constant of that sort whose `called` name the register lacks, or that has none, and `private-name` reports one a spec declares outside the vocabulary. A kind needs a `pattern`, a `sort`, or both; a kind with only a sort takes no part in `unregistered-subject`. The library example's register has such a kind, `members`.
- `same-words-apart` reports a `called`, `described` or `say` equation whose plain string another spec folder words the same way, as the start of a shared word. It needs no register.

## 0.1.3

- The convert-spec skill has a section on the shared vocabulary: a converter uses the words in `specs/vocabulary/`, adds a finer state as a constructor, puts a missing shared word into the vocabulary, and spells a request, tool or page as `subjects.json` has it. The worked example carries a vocabulary of its own, `examples/library/vocabulary/`.
- `lint` knows a shared vocabulary: Maude files in a folder named `vocabulary` that only name things. `vocabulary-states` reports a vocabulary file that states anything (an equation for `holds`, a saying, a rule, a `@spec`, `@stmt` or `@skip` tag); `private-word` reports an operator or a sort a spec declares under a name the vocabulary declares, and replaces `shared-operator-name` on that line.
- `lint` judges sayings against a register of subjects, `subjects.json` in the vocabulary folder or given with `--subjects <file>`: `unregistered-subject` reports a route, tool or page that matches a kind's pattern and is not among its names, and says how the register spells it when only parameter names or a trailing slash differ.
- `spec-proof vocabulary [--min <n>] <model.maude>...` prints the operator names declared in three or more spec folders, most-used first, as the start of a vocabulary.
- `spec-proof workspace <folder>` lays out what a converter reads (kernel, skill, worked example) and `spec-proof prompt <spec>` prints its instruction, so a converter runs under any agent tool, from the package or the image.
- The image carries the convert-spec skill, the agent file and the worked example under `/opt/spec-proof`, as the npm package does. Before, it held only the command and the kernel.

## 0.1.2

- The package ships `examples/library`, the worked example the convert-spec skill tells a converter to read. 0.1.1 left it out.
- `links` reports `skip-stale` for a `@skip` whose statement is gone; `--fix` deletes it unless `--since` shows the statement was reworded.
- A command that cannot run prints its reason in one line and exits 2, without a stack trace.
- `links --since <git-ref>` answers `statement-reworded` and `statement-removed` from git: the line that carried the hash at that commit is followed through the diff to the line that replaced it, or to its removal, and the message quotes both wordings. A tag reported reworded onto a line no longer also leaves that line `unmodelled-statement`. Without `--since`, outside a repository, for a spec new since the ref, or for a hash the old file lacks, the word-overlap guess stays; an unknown ref is an error.
- `links` ignores fenced code blocks of a spec: their lines are no headings, statements or link targets.
- `links` says what kind of drift a broken tag is: `statement-reworded` (replaces `stale-link`; never fixed) or `statement-removed`. `--fix` deletes the tag of a removed statement when the model states nothing under it and nothing names the statement, and follows a renamed heading when one unclaimed heading holds all the statements a part links.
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
