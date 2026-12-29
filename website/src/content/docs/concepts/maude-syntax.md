---
title: Maude syntax in ten minutes
description: Enough of the Maude language to read and write a spec-proof model, shown on one small program you can run.
sidebar:
  order: 0.5
---

This page teaches enough of [Maude](https://maude.cs.illinois.edu/) to read a spec-proof model and to change one. It follows a single program from the first line to the last: a garage with a fixed number of spaces. For the ideas behind the syntax, read [the mathematics behind Maude](/spec-proof/concepts/the-mathematics-behind-maude/) first.

## If you know another language

| In this language | The nearest thing you know |
|---|---|
| `sort` | a type |
| `subsort` | a subtype |
| `op` | the signature of a function or of a constructor |
| `eq` | one case of a function, chosen by pattern matching |
| `rl` | a transition of a state machine |
| `fmod`, `mod` | a module |
| `protecting`, `including` | an import |

Two things differ from most languages, and they cause most first mistakes.

- **Every statement ends with a space and a period.** `sort Car .` is right, and `sort Car.` is not: the language reads `Car.` as one word. The period ends a *statement*, not a line. A long rule may run over several lines and still has one period, at its end. The language needs the period because you invent the syntax of your own operators, so it cannot tell from the words alone where a statement stops, and a line break means nothing to it.
- A file is not run from top to bottom. A module only *declares* things. Something happens when you give a command, such as `reduce` or `search`, after the module.

## A module

```maude
*** A garage with a fixed number of spaces.
fmod GARAGE-FACTS is
  protecting NAT .
  protecting CONVERSION .
endfm
```

- A comment starts with `***` or `---` and runs to the end of the line.
- `fmod ... is ... endfm` is a **functional module**: sorts, operators and equations. `mod ... is ... endm` is a **system module**, which may also hold rules.
- `protecting NAT .` imports the built-in natural numbers and promises not to change what they mean. `including` imports without that promise. A spec-proof model uses `including` for the modules whose facts it adds to, and `protecting` for the ones it only uses.
- Module names are written in capitals by convention.

The rest of this page fills that module in.

## Commands: how you ask the machine

A module declares things and does nothing by itself. A **command** is a question you put to the machine *about* a module. `reduce`, `match`, `rewrite` and `search` are the commands this page uses, and the examples below use them before each is explained in full, so here is what they are.

| Command | The question it asks | It uses |
|---|---|---|
| `reduce` | What does this expression work out to? | equations |
| `match` | What must the variables stand for, so that this pattern is the same as this term? | nothing, it only compares |
| `rewrite` | Where does the system get to if it takes steps from here? It follows *one* way. | equations and rules |
| `search` | Can the system get from here to a state of this shape, by *any* way? | equations and rules |
| `show path` | Which steps led to the state a search found? | the search before it |

A command is written like a statement: the word, then what it is about, then a space and a period.

```maude
reduce 2 + 3 .
```

```maude
reduce in NAT : 2 + 3 .
rewrites: 1 in 0ms cpu (0ms real) (~ rewrites/second)
result NzNat: 5
```

The answer has three lines. The first repeats the command and names the module it was asked in. The second says how many replacements the machine made and how long it took. The third is the answer with its sort: `5`, which is an `NzNat`, a number that is not zero. The examples on this page show only the `result` line.

There are two places to write a command.

- **In a file, after the modules.** The machine reads the file from the top, takes in the modules, and answers each command when it reaches it. All the examples on this page are written that way.
- **At the prompt.** Started with no commands left to answer, the interpreter shows `Maude>` and waits. You type a command, it answers, and it waits again. `quit` ends it.

A command is asked in the module that was read last. To ask it in another one, name the module after the command, as the first line of the answer above does:

```maude
reduce in GARAGE-FACTS : parkedCars(parked(mini) free(0)) .
```

With spec-proof you seldom type any of these. `spec-proof check` writes the commands and reads the answers for you: a check is a series of `search` and `reduce` commands on your model. Knowing them helps when you want to try one equation or one rule by hand. [The commands in detail](#the-commands-in-detail) come back to each of them once there are rules to run.

## Sorts and subsorts

```maude
  sorts Car Fact State .
  subsort Fact < State .
```

A **sort** is a type. The first line declares three sorts at once and says *nothing* about how they relate. It is short for three separate lines:

```maude
  sort Car .
  sort Fact .
  sort State .
```

Sorts named on one line are as unrelated as sorts declared in different places. Two sorts become related in only two ways. A `subsort` line says that everything of one sort is also of the other, and the second line above says exactly that: every `Fact` is also a `State`, so one fact alone is already a state. An operator can also take one sort and give another, as `op parked : Car -> Fact .` does further down: a car is still not a fact, but a fact can be *about* a car.

### When to make a sort

Make a sort for each *kind of thing* the spec talks about: cars, members, books. A sort is what lets the machine refuse nonsense. With a sort `Car`, only a car can be parked:

```maude
fmod WITH-A-SORT is
  protecting NAT .
  sorts Car Fact .
  ops mini van : -> Car [ctor] .
  op parked : Car -> Fact [ctor] .
endfm
```

The module declares two cars, and says that only a car can be parked. Now three commands ask about three things. The first is a car:

```maude
reduce parked(mini) .
```

```maude
result Fact: parked(mini)
```

The second is a number, which is on line 9 of the file:

```maude
reduce parked(3) .
```

```maude
Warning: "sorts.maude", line 9: didn't expect token 3:
parked ( 3 <---*HERE*
Warning: "sorts.maude", line 9: no parse for term.
```

One mistake gives two warnings. The first says *where* reading stopped: after `parked (` the machine needed a car, it met the word `3`, and the arrow `<---*HERE*` points at the word it could not accept. `3` is a word it knows, a number, but a number is not a `Car`. The second warning says what was given up: "no parse for term" means the whole expression could not be read, so the command was *not* run. That is why no `result` line follows.

The third is a name that was never declared, on line 10:

```maude
reduce parked(mimi) .
```

```maude
Warning: "sorts.maude", line 10: bad token mimi.
Warning: "sorts.maude", line 10: no parse for term.
```

Here the first warning is different. "bad token" means the word `mimi` is not known *at all*: no declaration in the module introduces it. The cars are `mini` and `van`, and `mimi` is a typo. Again the expression could not be read, and nothing was run.

Both mistakes are caught **when the file loads**, long before any search runs. Read a warning in this order: the file and the line, then the word it names, then whether a statement or a term was lost.

Compare a car that is only a piece of text. Any text is accepted, a typo included:

```maude
fmod WITH-TEXT is
  protecting STRING .
  sort Fact .
  op parked : String -> Fact [ctor] .
  op isParked : Fact -> Bool .
  eq isParked(parked("mini")) = true .
  eq isParked(parked("van")) = true .
endfm

reduce isParked(parked("mini")) .
reduce isParked(parked("mimi")) .
```

```maude
result Bool: true
result Bool: isParked(parked("mimi"))
```

The typo loads without a warning. The second answer is neither `true` nor `false`: no equation matched, so the term came back as it was. In a model, a fact like that quietly takes part in nothing.

### When to use a subsort

Use a subsort when everything of one kind is *also* of another kind, and you want to use it wherever the wider kind is expected. In the garage, the operator that puts things side by side takes two states. Without the subsort a fact is not a state, and two facts cannot stand side by side:

```maude
fmod WITHOUT-A-SUBSORT is
  protecting NAT .
  sorts Car Fact State .
  ops mini van : -> Car [ctor] .
  op outside : Car -> Fact [ctor] .
  op free : Nat -> Fact [ctor] .
  op nothing : -> State [ctor] .
  op __ : State State -> State [ctor assoc comm id: nothing] .
endfm

reduce outside(mini) free(1) .
```

```maude
Warning: "sorts.maude", line 11: didn't expect token free:
outside ( mini ) free <---*HERE*
Warning: "sorts.maude", line 11: no parse for term.
```

The warning is for the `reduce` line. The machine read `outside ( mini )` as one fact and then met `free`. It expected the expression to end there, because nothing in this module lets a second thing follow a fact.

One added line makes a fact the smallest possible state, and a bag of facts is built from there:

```maude
  subsort Fact < State .
```

```maude
reduce outside(mini) free(1) .
result State: outside(mini) free(1)

reduce outside(mini) .
result Fact: outside(mini)
```

The answer names the *smallest* sort that fits: one fact alone is a `Fact`, and two side by side are a `State`.

### A rule of thumb

Start with one sort per noun in the spec, plus `Fact` and `State`. Take this spec:

```md
- A car drives into the garage when a space is free.
- A parked car drives out.
```

The nouns are the car and the space. The car becomes a sort, because the spec tells cars apart. The spaces are only counted, so the built-in `Nat` does for them:

```maude
  sorts Car Fact State .
  subsort Fact < State .
  ops mini van : -> Car [ctor] .
  op parked : Car -> Fact [ctor] .
  op free : Nat -> Fact [ctor] .
```

Add a subsort only when the language refuses something you know is fine, because one kind should have counted as another. In a spec-proof model you rarely write this one yourself: the kernel already declares `Fact`, `Soup` and the subsort between them, and a model adds the sorts for its own nouns.

## Operators

An operator is declared with its name, the sorts of its arguments, the sort of its result, and attributes in square brackets.

```maude
  ops mini van : -> Car [ctor] .
  op outside : Car -> Fact [ctor] .
  op parked : Car -> Fact [ctor] .
  op free : Nat -> Fact [ctor] .
```

- An operator with nothing before the arrow is a constant: `mini` and `van` are the two cars.
- `ops` declares several operators of the same shape at once. `ops mini van : -> Car [ctor] .` means exactly the same as the two lines `op mini : -> Car [ctor] .` and `op van : -> Car [ctor] .`, as `sorts` does for sorts.
- `[ctor]` marks a **constructor**: an operator that builds data and is not computed away. `parked(mini)` stays `parked(mini)`.
  Leaving `[ctor]` out changes nothing when the program runs: an operator with no equations stays as it is either way. The attribute states an intention, for the reader and for tools. spec-proof's linter reads it: a fact marked `[ctor]` must have a phrase, and one without the mark is not asked for one.

An underscore in a name marks the place of an argument, so an operator can be written between, after or around its arguments:

```maude
  op nothing : -> State [ctor] .
  op __ : State State -> State [ctor assoc comm id: nothing] .
  op _isFull : State -> Bool .
```

- `__` is two places and no name between them, so two states are joined by writing them **side by side**: `parked(mini) free(0)`.
- `assoc` says the grouping does not matter, `comm` says the order does not matter, and `id: nothing` says that `nothing` beside a state leaves it as it is. With these three, a state is a bag of facts. spec-proof calls it a [soup](/spec-proof/concepts/soup-and-facts/).
- `_isFull` is written after its argument: `(parked(mini) free(0)) isFull`.

### The operator you cannot see

In `nothing parked(mini)` two states are joined into one, and no sign between them says so. The operator that joins them is `__`, declared on this line:

```maude
  op __ : State State -> State [ctor assoc comm id: nothing] .
```

Its name is two underscores and nothing else. Each underscore marks the place of an argument, and there is no word between the places, so the operator is written by putting its two arguments next to each other. **The space is the operator.**

Every operator can also be written with its name in front and its arguments in brackets. Written that way, the join becomes visible:

```maude
reduce __(nothing, parked(mini)) .
reduce __(parked(mini), free(0)) == parked(mini) free(0) .
```

```maude
result Fact: parked(mini)
result Bool: true
```

`__(nothing, parked(mini))` and `nothing parked(mini)` are the same expression in two spellings. The operator could just as well have a word in its name. With `op _and_` in place of `op __`, a state would read `parked(mini) and free(0)`. A model uses the nameless form because a state with ten facts in it is easier to read without nine `and`s.

`nothing` is a state like any other: the empty one, as `0` is a number and `""` is a text. On its own it stays, and it can be given to any operator that takes a state:

```maude
reduce nothing .
reduce parkedCars(nothing) .
```

```maude
result State: nothing
result Zero: 0
```

### The four words in the brackets

`[ctor assoc comm id: nothing]` is a list of four attributes, separated by spaces. Each one tells the machine something about the operator `__`, the one that puts two states side by side.

| Attribute | Short for | What it says | Without it |
|---|---|---|---|
| `ctor` | constructor | This operator builds data. It is not a function to be computed. | Nothing changes when the program runs. |
| `assoc` | associative | Grouping does not matter: `(a b) c` is the same state as `a (b c)`, so the brackets can be left out. | Three facts side by side could not be written without brackets. |
| `comm` | commutative | Order does not matter: `a b` is the same state as `b a`. | A rule would only match facts written in the order the rule has them. |
| `id: nothing` | identity | `nothing` beside a state changes nothing: `nothing a` is the same state as `a`. | A pattern such as `parked(CAR) REST` could not match a state that is one fact alone, because `REST` would have nothing to take. |

An identity belongs to an *operator*, not to a sort. `0` is the identity of `+` and not of `*`, whose identity is `1`, although all of them are about numbers. In the same way `nothing` is the identity of `__` only: it disappears when it is an argument of `__`, and nowhere else.

The machine does not merely know these things, it *uses* them whenever it compares or matches. The commands below ask whether two states are the same, and then what `nothing` beside a fact is:

```maude
reduce parked(mini) free(1) == free(1) parked(mini) .
reduce (parked(mini) outside(van)) free(1) == parked(mini) (outside(van) free(1)) .
reduce nothing parked(mini) .
```

```maude
result Bool: true
result Bool: true
result Fact: parked(mini)
```

The first answer is `true` because of `comm`, the second because of `assoc`, and the third shows `id: nothing` at work: the `nothing` is gone.

Take the attributes away and the same question gets the other answer. This module joins two facts with a plain operator:

```maude
fmod PLAIN is
  sorts Fact State .
  subsort Fact < State .
  ops parked free : -> Fact [ctor] .
  op __ : State State -> State [ctor] .
endfm

reduce parked free == free parked .
```

```maude
result Bool: false
```

Together the three attributes turn "two things side by side" into a **bag**: a collection in which only the contents count. That is what lets an equation or a rule name the one or two facts it cares about and leave everything else to a variable such as `REST`.

## Variables

```maude
  vars CAR : Car .
  vars REST : State .
  vars SPACES : Nat .
```

The easiest way to see what a variable is for is to write a program *without* one.

### Without a variable

Say every car has four wheels. Without variables, that takes one equation for each car:

```maude
fmod WITHOUT-A-VARIABLE is
  protecting NAT .
  sort Car .
  ops mini van : -> Car [ctor] .
  op wheels : Car -> Nat .
  eq wheels(mini) = 4 .
  eq wheels(van) = 4 .
endfm
```

Two cars, two equations. A hundred cars would need a hundred equations that all say the same thing.

### With a variable

A variable lets one equation speak for *every* car:

```maude
  vars CAR : Car .
  eq wheels(CAR) = 4 .
```

Read `CAR` as the words **"whichever car"**. The equation says: the wheels of whichever car are 4. The line `vars CAR : Car .` only says that the word `CAR` is such a stand-in, and that it stands in for a car and for nothing else.

```maude
reduce wheels(mini) .
reduce wheels(van) .
```

```maude
result NzNat: 4
result NzNat: 4
```

When the machine is asked for `wheels(van)`, it holds that next to the left side of the equation, `wheels(CAR)`. The two are the same except in one place, where one has `van` and the other has `CAR`. A stand-in may be anything of its sort, so the equation applies, and for this one use `CAR` *is* `van`.

It is the same idea as the blank in a form letter. "Dear NAME, your order has shipped" is one letter for every customer, and `NAME` is whoever it is sent to. In TypeScript the nearest thing is the placeholder in `` `Dear ${name}` ``, or the parameter of a function.

### What the stand-in took is used on the right

A variable matters most when it appears on *both* sides of the equation. Whatever it stood for on the left is put in wherever it appears on the right:

```maude
  op oneMore : Nat -> Nat .
  vars NUMBER : Nat .
  eq oneMore(NUMBER) = NUMBER + 1 .
```

```maude
reduce oneMore(3) .
reduce oneMore(10) .
```

```maude
result NzNat: 4
result NzNat: 11
```

For `oneMore(3)`, `NUMBER` stands for `3`, so the right side becomes `3 + 1`. For `oneMore(10)` it stands for `10`. Nobody assigns `NUMBER` a value. It gets one each time the equation is used, from the term the equation is used on, and it has none in between.

### Naming a variable

The sort already says *what kind* of thing a variable stands for, so the name is free to say what the thing is *for*. `oneMore` works on any number at all, and `NUMBER` is the honest name there. In the garage the same sort gets another name:

```maude
  vars SPACES : Nat .
  op free : Nat -> Fact [ctor] .
  eq spaces(free(SPACES) REST) = SPACES .
```

Here the number is the count of free spaces, and the name says so. `vars SPACES : Nat .` reads "`SPACES` is whichever number of spaces", the way a TypeScript programmer writes `spaces: number` and not `number: number`.

### Why a variable has to be declared

In many languages you could write the equation with a bare name and no `vars` line. Here that does not load:

```maude
  op oneMore : Nat -> Nat .
  eq oneMore(n) = n + 1 .
```

```maude
Warning: "one-more.maude", line 4 (fmod UNDECLARED): bad token n.
Warning: "one-more.maude", line 4 (fmod UNDECLARED): no parse for statement
eq oneMore (n) = n + 1 .
```

A variable and a constant look the same where they are used. In `oneMore(n)` nothing says whether `n` is a stand-in for any number or the name of one particular thing, the way `mini` is one particular car. The language does not guess. A word that no line has introduced is an unknown word, and the equation is dropped.

There are two ways to introduce it. The first is the `vars` line. The second is to write the sort beside the name, at the place of use, which needs no separate line:

```maude
  eq oneMore(N:Nat) = N:Nat + 1 .
```

```maude
reduce oneMore(3) .
result NzNat: 4
```

The sort has to be repeated every time the name appears, so the `vars` line is shorter as soon as a variable is used more than once or in more than one equation.

### The operator already names the sort, so why say it again?

`op oneMore : Nat -> Nat .` says that the argument of `oneMore` is a number. It says that about the *place*, not about any word. The `vars` line says something about a *word*: that `NUMBER` is a stand-in, and for what. The two are separate because an equation does not have to put a variable in that place at all. Here the same place holds a particular number in one equation and a variable in the other:

```maude
fmod SIGN is
  protecting NAT .
  protecting STRING .
  op sign : Nat -> String .
  vars SPACES : NzNat .
  eq sign(0) = "Full" .
  eq sign(SPACES) = "Free" .
endfm

reduce sign(0) .
reduce sign(3) .
```

```maude
result String: "Full"
result String: "Free"
```

Two things in this module could not be worked out from the `op` line.

- In `sign(0)` the argument is not a stand-in. It is the number zero and nothing else. An equation is chosen by what stands in the place, and the language has to be told which words are particular things and which are stand-ins.
- `SPACES` is declared as `NzNat`, a number that is not zero, although the operator accepts any `Nat`. The sort of a variable may be *narrower* than the place it is used in, and then the equation speaks only for those terms. This is how the second equation leaves zero to the first.

So the `op` line says what may be given to the operator, and the sort of a variable says which of those one equation is about.

### Seeing what a variable takes

The command `match` shows this step on its own. On the left of `<=?` it takes an expression with variables in it, called a **pattern**, and on the right a real term. It prints what each variable has to stand for to make the two the same.

```maude
match parked(CAR) <=? parked(mini) .
```

```maude
Matcher 1
CAR --> mini
```

The pattern fits, and `CAR` stands for `mini`.

### The sort limits what fits

`CAR` was declared with the sort `Car`, so it can only stand for a car. A pattern for a parked car does not fit a fact about free spaces:

```maude
match parked(CAR) <=? free(1) .
```

```maude
No match.
```

### A variable for everything else

`REST` has the sort `State`, so it can stand for a whole bag of facts. In a pattern it takes whatever the other parts of the pattern left over:

```maude
match parked(CAR) REST <=? parked(mini) outside(van) free(0) .
```

```maude
Matcher 1
REST --> outside(van) free(0)
CAR --> mini
```

When nothing is left over, `REST` takes the empty state. This is the work `id: nothing` does:

```maude
match parked(CAR) REST <=? parked(mini) .
```

```maude
Matcher 1
REST --> nothing
CAR --> mini
```

### `REST` is an ordinary variable

Nothing about the name `REST` is special. It is a word chosen for the reader, and any other name does the same work:

```maude
match parked(CAR) BANANA:State <=? parked(mini) outside(van) free(0) .
```

```maude
Matcher 1
BANANA:State --> outside(van) free(0)
CAR --> mini
```

What makes it take "everything else" is its **sort**. A variable of sort `State` can stand for a whole bag of facts, of any size. A variable of sort `Fact` in the same place can stand for exactly one fact, so the pattern below asks for a state of exactly two facts. It does not fit a state of three, and it fits a state of two:

```maude
match parked(CAR) ONE:Fact <=? parked(mini) outside(van) free(0) .
match parked(CAR) ONE:Fact <=? parked(mini) free(0) .
```

```maude
No match.

Matcher 1
ONE:Fact --> free(0)
CAR --> mini
```

spec-proof models call this variable `SOUP`, because their state is a soup. A rule or an equation that forgets it only fits a state that holds the named facts and *nothing else*, which is a common first mistake.

### More than one way to fit

With two parked cars in the state, the pattern fits in two ways, and the machine finds both:

```maude
match parked(CAR) REST <=? parked(mini) parked(van) free(0) .
```

```maude
Matcher 1
REST --> parked(van) free(0)
CAR --> mini

Matcher 2
REST --> parked(mini) free(0)
CAR --> van
```

This is how the equation for `parkedCars` in the next section counts: it takes one parked car out, counts one, and goes on with the rest.

### The same name means the same thing

A variable used twice in one pattern must stand for the *same* term both times. This pattern asks for a car that is parked and outside at once, and no such car is in the state:

```maude
match parked(CAR) outside(CAR) REST <=? parked(mini) outside(van) free(0) .
```

```maude
No match.
```

Two different names may stand for two different cars:

```maude
match parked(CAR) outside(OTHER:Car) REST <=? parked(mini) outside(van) free(0) .
```

```maude
Matcher 1
REST --> free(0)
OTHER:Car --> van
CAR --> mini
```

`OTHER:Car` is a variable written where it is used, with its sort after a colon. It needs no `vars` line.

### Three things to remember

- A variable lives in one equation or one rule. `CAR` in one equation has nothing to do with `CAR` in the next.
- A `vars` line belongs to the module it is written in. A module that imports another does not get its variables and declares its own, which is why the garage's second module repeats `vars CAR : Car .`.
- spec-proof writes variables as whole words in capitals, `CAR` and never `C`, and its linter insists on it. A constant such as `mini` is written in lower case, so the two cannot be mixed up.

## Equations

An **equation** defines what an operator computes. The left side is a pattern, and the machine replaces whatever matches it by the right side.

```maude
  op parkedCars : State -> Nat .
  eq parkedCars(parked(CAR) REST) = 1 + parkedCars(REST) .
  eq parkedCars(REST) = 0 [owise] .
```

- The first equation matches any state that contains a parked car, *wherever* it stands in the bag. `REST` takes all the other facts, and may be empty.
- `[owise]` means "otherwise": this equation applies only when no other equation for the operator matches.

A condition is written with `ceq` and `if`. Text is joined with `+`, a number becomes text with `string(number, 10)`, and `if ... then ... else ... fi` chooses between two values:

```maude
  eq (free(0) REST) isFull = true .
  eq REST isFull = false [owise] .

  op spaces : State -> Nat .
  eq spaces(free(SPACES) REST) = SPACES .
  eq spaces(REST) = 0 [owise] .

  op sign : State -> String .
  eq sign(REST) = if REST isFull then "Full" else "Spaces: " + string(spaces(REST), 10) fi .
```

The brackets in `(free(0) REST) isFull` are needed. Without them the language cannot tell whether `isFull` belongs to the whole state or only to `REST`.

## Rules

A **rule** says what can happen. It has a label in square brackets, a left side, the arrow `=>`, and a right side. A rule with a condition starts with `crl`.

```maude
mod GARAGE is
  including GARAGE-FACTS .

  vars CAR : Car .
  vars SPACES : Nat .

  crl [drive-in] : outside(CAR) free(SPACES) => parked(CAR) free(sd(SPACES, 1))
    if SPACES > 0 .
  rl [drive-out] : parked(CAR) free(SPACES) => outside(CAR) free(SPACES + 1) .
endm
```

- The module is a `mod`, because it holds rules, and it imports the facts declared above.
- A rule names only the facts it changes. Every other fact in the state is left alone.
- `sd` is the difference of two natural numbers. Plain `-` does not exist for them, since the result could be negative.

The four signs that look alike mean four different things:

| Sign | Meaning | Where |
|---|---|---|
| `=` | is defined as | in an equation |
| `=>` | can become | in a rule |
| `==` | are these two equal? The answer is `true` or `false`. | inside a term |
| `=/=` | are these two different? | inside a term |

## The commands in detail

Now that the garage has equations and rules, each command has something to work on.

`reduce` applies equations until none matches, and prints the result:

```maude
reduce parkedCars(parked(mini) outside(van) free(0)) .
reduce (parked(mini) outside(van) free(0)) isFull .
reduce sign(outside(mini) outside(van) free(1)) .
```

```maude
result NzNat: 1
result Bool: true
result String: "Spaces: 1"
```

`rewrite` also applies rules, following *one* way through the system. The number in brackets is how many rules it may apply. Without it, this garage would never stop, since a car can drive in and out forever.

```maude
rewrite [1] outside(mini) outside(van) free(1) .
```

```maude
result State: outside(van) parked(mini) free(0)
```

`search` tries *every* way. It takes a start, an arrow, and a pattern to look for:

```maude
search outside(mini) outside(van) free(1) =>* parked(mini) parked(van) REST:State .
search outside(mini) outside(van) free(1) =>* REST:State such that REST:State isFull .
```

```maude
No solution.

Solution 1 (state 1)
REST:State --> outside(van) parked(mini) free(0)

Solution 2 (state 2)
REST:State --> outside(mini) parked(van) free(0)

No more solutions.
```

The first search proves that **two cars are never parked in a garage with one space**, whatever order they arrive in. The second finds both states in which the garage is full. The outputs above leave out the lines that report timing.

The arrow of a search says how far to look:

| Arrow | Looks at states reached in |
|---|---|
| `=>1` | exactly one step |
| `=>+` | one step or more |
| `=>*` | any number of steps, the start included |
| `=>!` | any number of steps, and only states where nothing more can happen |

## Running a file

Put the modules and the commands in a file and give it to the interpreter. `load` reads another file first, which is how a check file brings in the kernel and the models:

```sh
maude -no-banner garage.maude
```

```maude
load ../../kernel/all.maude
load spec.maude
```

With spec-proof you seldom run the interpreter yourself. `spec-proof check` loads the files and asks the commands for you.

## Mistakes the language does not stop for

The interpreter prints a warning for a mistake and then *carries on*. A module with a warning still loads, and the broken statement is silently missing. This file has two mistakes:

```maude
fmod BROKEN is
  sort Car .
  op mini : -> Car [ctor] .
  op plate : Car -> String.
  eq plate(mimi) = "MINI-1" .
endfm
```

```maude
Warning: "broken.maude", line 4 (fmod BROKEN): missing space between String and period.
Warning: "broken.maude", line 4 (fmod BROKEN): undeclared sort String.
Warning: "broken.maude", line 5 (fmod BROKEN): bad token mimi.
Warning: "broken.maude", line 5 (fmod BROKEN): no parse for statement
eq plate (mimi) = "MINI-1" .
```

Line 4 is the `op plate` line, and it gets two warnings for two mistakes. The space before the period is missing, and the sort `String` is not known, because the module never imported `STRING`. Line 5 is the equation. Its warning says `mimi` is a "bad token", a word no declaration introduces, and "no parse for statement" says the whole equation was dropped. Neither mistake stops the load, and the equation for `plate` does not exist afterwards.

This is why `spec-proof lint --load` reports every warning as a finding. See the [lint rules](/spec-proof/reference/lint-rules/).

## What a model adds

A spec-proof model is ordinary code in this language, written on the kernel. Everything on this page appears in it, with a few names of the kernel's own:

| You will see | It is |
|---|---|
| `{ ... }` | the braces around a state, so a rule matches the whole of it |
| `holds("lending:L4", SOUP)` | an operator from the kernel that a model gives equations for: is this statement true in this state? |
| `say`, `act`, `claim` | operators that give a fact, a rule and a statement their words |
| `*** @stmt L1 ...` | a comment that ties the code below it to a sentence of the spec |

From here, [soup and facts](/spec-proof/concepts/soup-and-facts/) and [rules](/spec-proof/concepts/rules/) show how a model uses them.
