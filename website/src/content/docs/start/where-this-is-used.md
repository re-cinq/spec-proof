---
title: Where this kind of checking is used
description: Real uses of Maude and of similar techniques, what they found, and what they cost, published where a figure exists and estimated where it does not.
sidebar:
  order: 4
---

spec-proof is new. The technique under it is not: writing a system as a mathematical model and letting a machine search the model has been used for thirty years on browsers, databases, spacecraft, phones and trains. This page lists the best documented cases, first for [Maude](https://maude.cs.illinois.edu/) and the tools built on it, then for similar techniques.

Three things about how to read it:

- *None* of these projects used spec-proof. They show what the technique finds, not what this tool has found.
- A figure without a label is one that the linked source states. Where no figure is published, the page gives an **estimate**, always marked with the word *estimate*, and [how the estimates are made](#how-the-estimates-are-made) shows the arithmetic and says which part of it is a guess.
- Most of the accounts were written by the people who did the work.

## What a missed contradiction costs

These are failures of specification or design, the kind of mistake a search through a model is built to find. No test failed first.

| Failure | Cost | What went wrong | Source |
|---|---|---|---|
| Knight Capital, 2012 | more than **$460 million** in about 45 minutes, and a $12 million penalty | A wrongly deployed order router sent millions of unwanted orders. | [SEC order](https://www.sec.gov/files/litigation/admin/2013/34-70694.pdf), [SEC press release](https://www.sec.gov/newsroom/press-releases/2013-222) |
| Intel Pentium division bug, 1994 | **$475 million** charge | The chip divided some numbers wrongly, and Intel replaced the chips. | [Wikipedia](https://en.wikipedia.org/wiki/Pentium_FDIV_bug), citing Intel's 1994 annual report |
| Ariane 5, first flight, 1996 | more than **$370 million** | A number that fitted in the older rocket's software did not fit in the new one. The inquiry called it "specification and design errors". | [ESA press release](https://www.esa.int/Newsroom/Press_Releases/Ariane_501_-_Presentation_of_Inquiry_Board_report), cost from [Wikipedia](https://en.wikipedia.org/wiki/Ariane_flight_V88) |
| Mars Climate Orbiter, 1999 | part of a **$327.6 million** programme of two spacecraft | One program wrote a file in imperial units and another read it as metric. | [NASA mission page](https://nssdc.gsfc.nasa.gov/nmc/spacecraft/display.action?id=1998-073A), [NASA report](https://llis.nasa.gov/llis_lib/pdf/1009464main1_0641-mr.pdf) |
| All software errors in the United States, estimated in 2002 | **$59.5 billion** a year | The estimate covers the yearly cost of inadequate testing to the whole economy. | [NIST report](https://www.nist.gov/document/report02-3pdf) |

## Maude and the tools built on it

### The language itself

[Maude](https://maude.cs.illinois.edu/) has been developed since 1991 by SRI International, the University of Illinois at Urbana-Champaign, and universities in Madrid, Málaga, València and Oslo. It is free software. Its [manual](https://github.com/maude-lang/maude-lang.github.io/releases/download/maude/Maude3.5.1-manual.pdf) says that the longest support has perhaps come from the United States Office of Naval Research, and it names DARPA, the National Science Foundation and the Spanish ministry of education and science beside it.

No total budget is published. The National Science Foundation's records list 11 awards led by the language's main designer, José Meseguer, between 1987 and 2016, which add up to about **$2.4 million**. Not all of them are for the language alone. Two examples are [award 1319109](https://www.nsf.gov/awardsearch/showAward?AWD_ID=1319109) for $250,000 and [award 0716638](https://www.nsf.gov/awardsearch/showAward?AWD_ID=0716638) for $500,000. The team keeps its own [list of applications](https://maude.cs.illinois.edu/applications).

### Thirteen ways to fake the address bar of Internet Explorer

In 2007, researchers at Microsoft Research and the University of Illinois modelled the logic that decides what the browser shows in its address bar and status bar. The search looked for states in which the browser shows one site while the user is on another. It found **13 new ones**, and the browser team confirmed all of them. No budget is published. As an estimate, five authors and one model of one browser come to about one person-year, or about **$250,000**. The source is the [paper's page at Microsoft Research](https://www.microsoft.com/en-us/research/publication/a-systematic-approach-to-uncover-security-flaws-in-gui-logic/).

### The 5G and TLS 1.3 standards

Tamarin is a tool that checks security protocols, and it [needs Maude installed to run](https://tamarin-prover.com/manual/master/book/002_installation.html), because it uses the language's engine for matching. Tamarin was used on the login procedure of 5G phone networks and on TLS 1.3, the protocol behind the padlock in a browser, before each standard was final. For 5G the authors [report](https://doi.org/10.1145/3243734.3243846) that "some critical security goals are not met, except under additional assumptions missing from the standard". For TLS 1.3 the [analysis](https://tls13tamarin.github.io/TLS13Tamarin/) revealed an unexpected behaviour that weakens authentication in some implementations. No budget is published. As an estimate, each analysis is about two person-years of a university team of five or six, so about **$500,000** each and about $1 million for the two.

### Security keys and banking hardware

[Maude-NPA](https://maude.cs.illinois.edu/tools/maude-npa) starts from a state in which an attack has succeeded and searches *backwards* to see whether an attacker can get there. In 2018 it [proved security properties of the YubiKey and found the known attacks on the YubiHSM](https://easychair.org/publications/paper/qkkq), a hardware security module. The National Science Foundation funded a related four-university project with about $1.2 million.

### NASA's language for spacecraft plans

PLEXIL is the language in which NASA writes plans that a spacecraft carries out on its own. NASA Langley wrote the exact meaning of PLEXIL in [Maude](https://maude.cs.illinois.edu/), and the [paper](https://arxiv.org/abs/1002.2872) reports "two issues at the design level of the original PLEXIL semantics" found that way. The work is listed on [NASA's PLEXIL page](https://shemesh.larc.nasa.gov/fm/PLEXIL/). No budget is published. As an estimate, three authors and one language definition come to about one person-year, or about **$250,000**.

The manual tells a smaller story from NASA Ames. A component that checks a log of events against a formula of temporal logic was written in about one page of this language. It replaced about 5,000 lines of Java that had taken an experienced programmer more than a month to write, and the Java ran about three times more slowly.

### Cassandra, Megastore and other cloud databases

A research centre at the University of Illinois modelled real cloud storage systems and checked which guarantees they actually give. For Apache Cassandra, a model of **1,000 lines** stood in for 345,000 lines of code, and its predictions of performance matched measurements on the real system. For Google's Megastore, the model was the first reasonably detailed public description of the system. For another design, P-Store, the search found a real error. The source is the [book chapter](https://courses.grainger.illinois.edu/cs524/fa2020/ACC-book-chapter-3.pdf).

The United States Air Force [announced the centre with $6 million](https://grainger.illinois.edu/news/stories/2011-05-06-new-assured-cloud-computing-center-be-established-illinois) in 2011. That figure covers the whole centre, of which this modelling was one part.

### Network protocols and avionics, with time

[Real-Time Maude](https://olveczky.se/RealTimeMaude/) adds clocks to the language. On a multicast network protocol it [found design errors](https://olveczky.se/RealTimeMaude/AER-NCA/index.html) that the protocol's own developers had not found by simulation and testing. On a model of an airplane's turning control, the analysis [showed that the original design did not work](https://arxiv.org/pdf/1301.0038) and led to a redesign. Part of this work was [paid for by Rockwell Collins and Boeing](https://www.ideals.illinois.edu/items/17169/bitstreams/61966/data.pdf). The amounts are not published. As an estimate, each of the two studies is about one person-year of a researcher, so about **$250,000** each.

### Cell biology

Pathway Logic at SRI International writes the way signals travel inside a cell as rules, so that a biologist can ask whether a cell can get from one state to another. The team's [list of applications](https://maude.cs.illinois.edu/applications) says the models are used to explain the effects of drugs. No budget is published. As an estimate, a group of about three researchers who have spent part of their time on it since the early 2000s adds up to about twenty person-years, or about **$5 million**. This is the weakest estimate on the page, because the size of the group over the years is a guess.

### A company: Runtime Verification

The K framework began as a way of using [Maude](https://maude.cs.illinois.edu/) to write down the exact meaning of a programming language, as its author [recounts](https://fsl.cs.illinois.edu/publications/rosu-2015-meseguer.pdf). It later got its own implementation, and a company, Runtime Verification, sells verification built on it. This is the case with the most published money.

- The company wrote the complete meaning of the Ethereum Virtual Machine, the computer that runs smart contracts. It passed the official suite of 40,683 tests and, in the words of the [paper](https://www.ideals.illinois.edu/items/102260/bitstreams/327503/data.pdf), revealed "ambiguities and potential sources of error" in the existing definition.
- It [verified the deposit contract of Ethereum 2.0](https://runtimeverification.com/blog/end-to-end-formal-verification-of-ethereum-2-0-deposit-smart-contract), the contract that holds all staked ether, and found bugs in the contract and in the compiler.
- The Ethereum Foundation gave it a [grant of **$500,000**](https://blog.ethereum.org/2018/03/07/announcing-beneficiaries-ethereum-foundation-grants) in 2018.
- The National Science Foundation gave it about $1.6 million in two small-business awards, and United States spending records list six NASA contracts that add up to about $2.4 million.
- In 2021 it [raised **$5.3 million**](https://runtimeverification.com/blog/runtime-verification-raises-5-3-million-to-advance-blockchain-security) from investors, and said that all its funding until then had come from grants and contracts.

## Similar techniques in industry

These projects use other languages and tools. The idea is the same: a model, and a machine that searches or proves.

| Who | What they did | What it found | Money | Source |
|---|---|---|---|---|
| Amazon Web Services | Wrote models of the core of S3, DynamoDB and EBS in TLA+, a language for such models. | Design bugs in every system, one of which needed **35 steps** in a particular order. Engineers got useful results after 2 to 3 weeks of learning. | Estimate: about **$40,000** a system, about $400,000 for the ten systems. | [Paper](https://lamport.azurewebsites.net/tla/formal-methods-amazon.pdf) |
| Microsoft | Modelled the memory system of the Xbox 360 in TLA+. | A bug that would have frozen every console after about four hours, and that the chip maker's own tests would not have found. | Estimate: about **$100,000**. | [Leslie Lamport's account](https://lamport.azurewebsites.net/tla/industrial-use.html) |
| Microsoft Azure Cosmos DB | Modelled writing to several regions at once. | A critical bug, found "before writing a single line of code". | Estimate: about **$100,000**. | [Repository](https://github.com/Azure/azure-cosmos-tla) |
| MongoDB and Elastic | Model their replication and cluster coordination in TLA+. | MongoDB reports that one way of tying the model to the code worked and another did not. | Estimate: about **$250,000** for each company. | [MongoDB paper](https://arxiv.org/abs/2006.00915), [Elastic models](https://github.com/elastic/elasticsearch-formal-models) |
| NASA, Deep Space 1 | Checked the spacecraft's autonomy software with the SPIN model checker before flight. | Five concurrency errors that the developers said testing would not have found. A deadlock later happened in flight, in a part that had *not* been checked. | 12 person-weeks of modelling and 1 week of checking. Estimate: about **$60,000**. | [NASA report](https://ntrs.nasa.gov/api/citations/20000055731/downloads/20000055731.pdf) |
| Paris Métro line 14 | Derived the safety software of the driverless line from 110,000 lines of mathematical models, with proofs. | The builders report no bug after the proofs, in testing or in service since 1998. | Estimate: at most **$86 million** for all of the safety software. | [Builders' account](https://arxiv.org/pdf/2005.07190) |
| seL4, an operating system kernel | Proved that 8,700 lines of kernel do exactly what the specification says. | 160 bugs in the code on the way. | About 25 person-years, or about **$700 a line**. Estimate: about **$6 million**. | [Paper](https://www.sigops.org/s/conferences/sosp/2009/papers/klein-sosp09.pdf), [cost figures](https://trustworthy.systems/projects/OLD/l4.verified/numbers) |
| CompCert, a C compiler used at Airbus | Proved that the compiled program behaves like the source. | A test campaign that found more than 325 bugs in other compilers found none in its proved parts. | About 3 person-years. Estimate: about **$0.7 million**. | [Paper](https://xavierleroy.org/publi/compcert-CACM.pdf), [independent tests](https://users.cs.utah.edu/~regehr/papers/pldi11-preprint.pdf) |
| Intel | Has formally verified arithmetic hardware since the division bug above, for the Pentium 4 and the Core i7 among others. | Not stated. For one part of the Core i7 the proofs replaced testing entirely. | About 20 person-years for that part of the Core i7. Estimate: about **$5 million**. | [Talk at a NASA symposium](https://ntrs.nasa.gov/citations/20100024466), [Core i7 paper](https://sos-vo.org/node/1371) |
| DARPA, the HACMS programme | Rebuilt the software of a military helicopter with proved parts. | Professional attackers had six weeks and could not break in. | Estimate: about **$50 million**. | [DARPA case study](https://www.darpa.mil/news/resources/case-studies/hacms) |
| Airbus | Proves the absence of crashes such as overflow in flight control software with the Astrée analyser. | No run-time error in 132,000 lines of A340 flight control code, shown automatically. | Estimate: about **$3 million** to build the analyser up to that result. | [Astrée](https://www.astree.ens.fr/) |
| Meta | Runs the Infer analyser on every code change. | Hundreds of potential bugs fixed each month before they ship. | Estimate: about **$5 million** a year. | [Meta engineering](https://engineering.fb.com/2015/06/11/developer-tools/open-sourcing-facebook-infer-identify-bugs-before-you-ship/) |

### How the estimates are made

Every estimate on this page is made the same way: **people, times time, times one price for a year of a person's work**.

The price comes from the one project that publishes both its effort and its cost. The seL4 team gives about $700 for each of 8,700 lines, which is about $6 million, and about 25 person-years of work. That is about **$240,000 for one person-year**, which covers salary, office, machines and management. The estimates round it to $250,000 a year, $20,000 a month and $5,000 a week.

The time is the weak part. Where the source states the effort, the estimate is only a multiplication. Where it does not, the effort is a guess made here from what the source does state, such as the number of authors and the size of the model. The table says which is which.

| Entry | What the source states | What is guessed here | Estimate |
|---|---|---|---|
| seL4 | $700 a line, 8,700 lines, about 25 person-years | Nothing | $6 million |
| CompCert | About 3 person-years | Nothing but the price of a year | $0.7 million |
| Intel, Core i7 | About 20 person-years | Nothing but the price of a year | $5 million |
| Deep Space 1 | 12 person-weeks of modelling, 1 week of checking | Nothing but the price of a week | $60,000 |
| Amazon Web Services | 10 systems, 7 teams, 2 to 3 weeks to learn, models of 102 to 939 lines | One engineer for two months on each system | $40,000 a system |
| Xbox 360 | One engineer and one intern | Three months for the two of them | $100,000 |
| Cosmos DB | One design modelled before it was coded | Two engineers for three months | $100,000 |
| MongoDB and Elastic | Three authors on the MongoDB paper | One person-year in each company | $250,000 each |
| Internet Explorer | Five authors, one model | One person-year | $250,000 |
| PLEXIL | Three authors, one language definition | One person-year | $250,000 |
| Real-Time Maude | Two case studies | One person-year for each | $250,000 each |
| 5G and TLS 1.3 | Six and five authors | Two person-years for each analysis | $500,000 each |
| Astrée | Seven or eight researchers, started in November 2001, result on the A340 two years later | About half of their time | $3 million |
| Pathway Logic | A research group, active since the early 2000s | Three researchers at a third of their time for twenty years | $5 million |
| Meta, Infer | The analyser runs on every code change | A team of twenty | $5 million a year |
| HACMS | Six organisations, three phases of 18 months | Eight people in each organisation | $50 million |
| Paris Métro line 14 | 86,000 lines of safety software | The $1,000 a line that the seL4 team quotes for conventional high-assurance software, taken as a ceiling | At most $86 million |

Read an estimate as **the right number of zeros and no more**. A guessed effort can easily be wrong by a factor of three in either direction, wages in 1998 Paris were not those of 2009 Sydney, and a grant or a research group pays for more than the one result named here.

## What it costs

Only a few projects publish what they spent. Together with the estimates above, they sit at two ends of a scale.

At the heavy end is a full proof of the code itself. The seL4 team gives about **$700 for each line of code**, and compares it with $1,000 a line for the conventional certification of high-assurance software. Proofs of this kind cost **millions**: about $6 million for seL4 and, by estimate, about $5 million for one part of an Intel processor.

At the light end is a model of the design and no proof of the code. Amazon reports that an engineer gets useful results after two to three weeks. The Cassandra model was 1,000 lines for a system of 345,000. The NASA component was one page. By estimate, a model of this kind costs **tens of thousands of dollars** for one system, which is about a hundredth of a full proof.

spec-proof sits at the light end. It checks a model of the spec and never looks at the code, and a model of one spec is a file of at most 200 lines. What one conversion by an agent costs is measured under [recommended models](/spec-proof/reference/recommended-models/).

## What these cases do not show

- They do not show that a checked model makes the code right. The Deep Space 1 deadlock happened in a part nobody had modelled, and a model says nothing about what was left out of it.
- They are the successes. Projects that tried this and stopped rarely write about it. MongoDB's paper is unusual because it reports what did not work.
- The budgets of research centres and grants cover more than the work described here, so they are upper bounds and not prices.

## Read further

- The [Maude manual](https://github.com/maude-lang/maude-lang.github.io/releases/download/maude/Maude3.5.1-manual.pdf), version 3.5.1.
- [The mathematics behind Maude](/spec-proof/concepts/the-mathematics-behind-maude/) on this site, a crash course in the logic.
- José Meseguer, [Twenty years of rewriting logic](https://doi.org/10.1016/j.jlap.2012.06.003), 2012, a survey of the logic and its uses.
