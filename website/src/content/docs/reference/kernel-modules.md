---
title: Kernel modules
description: The nine Maude modules every model is written on.
sidebar:
  order: 6
---

The **kernel** is in `kernel/`. `kernel/all.maude` loads all of it in order. *Nothing* in it names a product, a language or a framework.

| Module | File | In one line |
|---|---|---|
| `SOUP` | `soup.maude` | the state of any model: a **soup** of facts in braces |
| `PHRASES` | `phrases.maude` | the words a model is told in |
| `CLOCK` | `clock.maude` | time as a counter of steps that stops at the horizon |
| `AGREEMENT` | `agreement.maude` | what specs say about one thing must agree |
| `SCREEN` | `screen.maude` | a screen as structure: which part shows what, and where it sits |
| `SERVICE` | `service.maude` | a service as what it answers |
| `REACH` | `reach.maude` | looks at every state a model reaches |
| `STORY` | `story.maude` | tells the shortest way to a broken statement |
| `PROMISE` | `promise.maude` | what a spec promises will happen in the end |

A model includes what it uses: `SOUP` *always*, `SCREEN` and `SERVICE` for sayings, `PROMISE` for promises, `CLOCK` for time. A check module includes the model and `STORY`.

## SOUP

| Declared | Meaning |
|---|---|
| sorts `Fact`, `Soup` | a fact is a soup; a soup is facts side by side |
| `none` | the empty soup |
| `{_}` | a state: a soup in braces |
| `has(fact, soup)` | the fact is in the soup |
| `added(before, after)` | the facts of the second soup that the first lacks |
| `upTo(limit, count)` | a counter that stops at its limit |
| `holds("<statement>", soup)` | the statement is kept in this state; you give the equations |
| `amendedBy("<statement>")` | the later statement declared to rewrite this one; `""` when none |
| `without("<statement>")`, `withdrawn("<statement>", soup)` | the switch the check uses to take an older statement as written |
| `checked` | the spec a check file is the check of |
| `scenario("<name>")` | an example, true when the model agrees |
| `start("<name>")` | a soup a search starts from |

## PHRASES

| Declared | Default | Meaning |
|---|---|---|
| `say(fact)` | `"?"` | a fact that starts to hold; `""` for one not worth saying |
| `unsay(fact, soup)` | `""` | a fact that stops holding, given what holds now |
| `act('label)` | `"?"` | what happens when the rule with that label fires |
| `claim("<statement>")` | `"?"` | the rule a statement states, as a sentence |

`"?"` means **no phrase was given**. A story prints that as missing.

## CLOCK

| Declared | Meaning |
|---|---|
| `now(time)` | a fact: the step the clock is at |
| `horizon` | the last step the clock reaches; 6 unless a model states its own |
| rule `time-passes` | moves `now` one step on, while below the horizon |

## AGREEMENT

| Declared | Meaning |
|---|---|
| `says(statement, subject, property, value)` | one **saying** |
| `_;;_`, `nothingSaid` | sayings joined, and none |
| `said(soup)` | everything every loaded spec says in that state; a check module joins its specs' sayings |
| `exclusive("<property>")` | only one subject may hold a given value of it |
| `refers("<property>")` | its value names a subject some spec must define |
| `defined("<subject>")` | that subject exists |
| `covers("<subject>", "<narrower subject>")` | the first subject takes in the second, so their values must agree |
| `conflictsIn(sayings)` | the conflicts among them: `two values`, `taken twice`, `leads nowhere` |
| `holds("agreement", soup)` | no undeclared conflict in what is said in this state |

## SCREEN and SERVICE

| Declared | Meaning |
|---|---|
| `shows(statement, part, property, value)` | a saying about the subject `"screen " + part`, which also says the part is there |
| `hides(statement, part)` | a saying that the part is not there; it conflicts with any `shows` of the same part in the same state |
| `shows(statement, part, "within", container)` | the part sits in the container, and the container is there as well |
| `answers(statement, request, property, value)` | a saying about the subject `"request " + request`, for every caller |
| `answersTo(statement, caller, request, property, value)` | a saying about the subject `"request " + request + " as " + caller`; it must agree with what `answers` says of the request |
| `exclusive("slot")` | two parts cannot sit in one slot |
| `refers("link")` | a link must lead to a page some spec defines |
| `refers("redirect")` | a redirect must lead to a request some spec defines |

## PROMISE

| Declared | Meaning |
|---|---|
| `promise("<statement>")` | the formula that statement promises; you give the equation |
| `there(fact)` | a proposition: the fact is in the state |
| `kept("<statement>")` | a proposition: the statement holds in the state |

It includes [Maude](https://maude.cs.illinois.edu/)'s `MODEL-CHECKER`, so the operators of linear temporal logic are at hand: `[]`, `<>`, `U`, `->`, `/\`, `\/`, `~`.

## REACH and STORY

The command calls these; a model *seldom* does.

| Declared | Meaning |
|---|---|
| `conflictsAt('MODULE, soup)` | every conflict between the sayings of one state, and every `action` that `cannot happen` there; the command asks it of every state Maude's own `search` reaches |
| `story('MODULE, soup, "<statement>")` | the story of the shortest way to break the statement, or one line saying it is kept |

`conflictsAt` looks at a state through [Maude](https://maude.cs.illinois.edu/)'s own view of the model (the meta level) only when a saying names an `action`, which is why the kernel needs to know **nothing about your facts and rules**. `conflictsIn` is memoised, so a set of sayings that repeats across states is compared once. The dead rules are not found in the kernel: the command reads the rules on the arcs of the search graph.
