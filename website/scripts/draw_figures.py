import html
import re
from pathlib import Path

FIGURES = Path(__file__).resolve().parent.parent / "src" / "figures"
WIDTH = 760

STYLE = """
.fig { font-family: var(--sl-font, system-ui, sans-serif); }
:where(.fig) text { fill: var(--sl-color-white, #0b0b0b); font-size: 14px; }
.fig-panel { fill: var(--fig-panel, #f3f5ff); }
.fig-card { fill: var(--fig-card, #fff); stroke: var(--fig-stroke, #d5dbf5); }
.fig-chip { fill: var(--fig-panel, #f3f5ff); }
.fig-ghost { fill: none; stroke-dasharray: 4 4; }
.fig-dashed { stroke-dasharray: 5 4; }
.fig-hot, .fig-done, .fig-part-left, .fig-part-head, .fig-part-control { stroke-width: 2; }
.fig-hot { stroke: var(--fig-alert, #d9283a); }
.fig-done, .fig-part-head { stroke: var(--fig-good, #128a4b); }
.fig-part-left { stroke: var(--fig-accent, #4a55cc); }
.fig-part-control { stroke: var(--fig-warm, #c9560a); }
.fig-mono, .fig-mono-small { font-family: var(--__sl-font-mono, ui-monospace, Menlo, Consolas, monospace); font-size: 13px; }
.fig-mono-small { font-size: 11px; fill: var(--sl-color-gray-2, #474747); }
.fig-big { font-size: 20px; }
.fig-strong { font-weight: 600; }
.fig-kicker { font-family: var(--font-headings, system-ui, sans-serif); font-size: 12px; font-weight: 600; letter-spacing: 1.5px; fill: var(--fig-accent, #4a55cc); }
.fig-muted, .fig-small { fill: var(--sl-color-gray-3, #727272); font-size: 13px; }
.fig-small { font-size: 12px; }
.fig-accent { fill: var(--fig-accent, #4a55cc); font-weight: 600; }
.fig-alert { fill: var(--fig-alert, #d9283a); }
.fig-line, .fig-line-accent, .fig-line-hot, .fig-rule { fill: none; stroke: var(--sl-color-gray-3, #727272); stroke-width: 1.5; }
.fig-rule { stroke: var(--fig-stroke, #d5dbf5); stroke-dasharray: 3 5; }
.fig-line-accent { stroke: var(--fig-accent, #4a55cc); stroke-width: 2; }
.fig-line-hot { stroke: var(--fig-alert, #d9283a); stroke-width: 2.5; }
.fig-line-warm { fill: none; stroke: var(--fig-warm, #c9560a); stroke-width: 2; }
.fig-wall { fill: none; stroke: var(--sl-color-gray-3, #727272); stroke-width: 2; stroke-linejoin: round; }
.fig-ground { stroke: var(--fig-stroke, #d5dbf5); stroke-width: 2; }
.fig-blue { fill: var(--fig-accent, #4a55cc); }
.fig-orange { fill: var(--fig-warm, #c9560a); }
.fig-green { fill: var(--fig-good, #128a4b); }
.fig-dark { fill: var(--sl-color-gray-2, #474747); }
.fig-glass { fill: var(--fig-card, #fff); opacity: 0.85; }
.fig-tiny { font-size: 10.5px; fill: var(--sl-color-gray-2, #474747); }
.fig-ticket { fill: var(--fig-card, #fff); stroke: var(--fig-warm, #c9560a); stroke-width: 1.5; stroke-dasharray: 3 2; }
.fig-on { fill: var(--fig-card, #fff); font-size: 13px; font-weight: 600; }
.fig-line-good { fill: none; stroke: var(--fig-good, #128a4b); stroke-width: 3; stroke-linecap: round; }
.fig-bar-shut { fill: none; stroke: var(--fig-alert, #d9283a); stroke-width: 3; stroke-linecap: round; }
.fig-good { fill: var(--fig-good, #128a4b); font-weight: 600; }
.fig-tip { fill: var(--sl-color-gray-3, #727272); }
.fig-tip-accent { fill: var(--fig-accent, #4a55cc); }
.fig-tip-hot { fill: var(--fig-alert, #d9283a); }
.fig-tip-warm { fill: var(--fig-warm, #c9560a); }
.fig-under-left, .fig-under-control, .fig-under-head, .fig-under-right { stroke-width: 3; stroke-linecap: round; }
.fig-under-left { stroke: var(--fig-accent, #4a55cc); }
.fig-under-control { stroke: var(--fig-warm, #c9560a); }
.fig-under-head { stroke: var(--fig-good, #128a4b); }
.fig-under-right { stroke: var(--sl-color-gray-3, #727272); }
"""


def svg(name, height, label, body, width=WIDTH):
    tips = "".join(
        f'<marker id="{name}-tip{suffix}" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto-start-reverse">'
        f'<path class="fig-tip{suffix}" d="M0 0 10 5 0 10z"/></marker>'
        for suffix in ("", "-accent", "-hot", "-warm")
    )
    document = (
        f'<svg xmlns="http://www.w3.org/2000/svg" class="fig" viewBox="0 0 {width} {height}" role="img" aria-label="{label}">\n'
        f"<style>{STYLE}</style>\n<defs>{tips}</defs>\n"
        f'<rect class="fig-panel" width="{width}" height="{height}" rx="20"/>\n'
        f"{body}\n</svg>\n"
    )
    (FIGURES / f"{name}.svg").write_text(document)


def card(x, y, w, h, kind=""):
    return f'<rect class="fig-card{kind}" x="{x}" y="{y}" width="{w}" height="{h}" rx="10"/>'


def text(x, y, content, kind="fig-label", anchor="middle"):
    return f'<text class="{kind}" x="{x}" y="{y}" text-anchor="{anchor}">{content}</text>'


def arrow(name, x1, y1, x2, y2, kind=""):
    return f'<path class="fig-line{kind}" d="M{x1} {y1} {x2} {y2}" marker-end="url(#{name}-tip{kind})"/>'


def equation_and_rule():
    name = "equation-and-rule"
    parts = []
    for left, title, meaning, first, second, note in (
        (24, "EQUATION", "Two things are the same.", "2 plus 2", "4", "Either one may replace the other, at any time."),
        (392, "RULE", "One situation can become another.", "approved", "paid", "It goes one way, and only if it fires."),
    ):
        parts += [
            card(left, 24, 344, 196),
            text(left + 24, 58, title, "fig-kicker", "start"),
            text(left + 24, 84, meaning, "fig-label", "start"),
            card(left + 24, 108, 124, 44, " fig-chip"),
            text(left + 86, 136, first, "fig-mono"),
            card(left + 196, 108, 124, 44, " fig-chip"),
            text(left + 258, 136, second, "fig-mono"),
            text(left + 24, 192, note, "fig-muted", "start"),
        ]
    parts += [
        '<path class="fig-line-accent" d="M184 125h24M184 135h24"/>',
        arrow(name, 552, 130, 582, 130, "-accent"),
    ]
    svg(name, 244, "An equation says two things are the same. A rule says one situation can become another.", "\n".join(parts))


def term_tree():
    name = "term-tree"
    parts = []

    def node(x, y, word):
        return card(x - 48, y, 96, 32) + text(x, y + 21, word, "fig-mono")

    for y, word in ((52, "book"), (116, "lentTo"), (180, "anna")):
        parts.append(node(190, y, word))
    parts += [arrow(name, 190, 84, 190, 114), arrow(name, 190, 148, 190, 178)]
    parts.append(text(190, 250, "book(lentTo(anna))", "fig-mono fig-accent"))

    parts.append(node(560, 28, "plus"))
    for x in (470, 650):
        parts += [
            arrow(name, 560 + (x - 560) * 0.3, 60, x, 82),
            node(x, 84, "next"),
            arrow(name, x, 116, x, 130),
            node(x, 132, "next"),
            arrow(name, x, 164, x, 178),
            node(x, 180, "zero"),
        ]
    parts.append(text(560, 250, "next(next(zero)) plus next(next(zero))", "fig-mono fig-accent"))
    parts.append('<path class="fig-rule" d="M380 32v224"/>')
    svg(name, 276, "Two terms drawn as trees: book over lentTo over anna, and plus over two branches of next, next, zero.", "\n".join(parts))


def changed(words):
    return f'<tspan class="fig-accent">{words}</tspan>'


def plain(words):
    return html.unescape(re.sub(r"<[^>]+>", "", words))


# A step figure is as wide as the text column of a page, so its words are shown at the size they are drawn in.
STEPS_WIDTH = 640


def lines_of(parts, most):
    """Parts, which are the facts of a state or the words of a sentence, broken into lines of at most so many letters."""
    lines = [[]]
    for part in parts:
        if lines[-1] and len(plain(" ".join(lines[-1] + [part]))) > most:
            lines.append([])
        lines[-1].append(part)
    return [" ".join(line) for line in lines]


def facts(words):
    """The facts of a state as a list, with the ones marked by a star set as changed."""
    return [changed(fact[1:]) if fact.startswith("*") else fact for fact in words.split()]


SCENE_WIDTH = 250
SCENE_HEIGHT = 74


def steps(name, label, rows, ending, ending_kind=" fig-done", mono_titles=True, scenes=None):
    """A run told step by step: each state in a card, and beside each arrow what was applied and why it fits.
    Everything starts at the same left edge, so that a state can be compared with the one above it."""
    parts = [text(24, 34, "START", "fig-kicker", "start")]
    y = 44
    for index, (state, step) in enumerate(rows):
        lines = [state] if isinstance(state, str) else lines_of(state, 38 if scenes else 68)
        height = max(40 + 20 * (len(lines) - 1), SCENE_HEIGHT + 20 if scenes else 0)
        top = y + (height - 20 * len(lines)) / 2 + 15
        parts.append(card(24, y, STEPS_WIDTH - 48, height, "" if step else ending_kind))
        parts += [text(44, top + 20 * line, words, "fig-mono", "start") for line, words in enumerate(lines)]
        if scenes:
            parts += scenes[index](STEPS_WIDTH - 36 - SCENE_WIDTH, y + (height - SCENE_HEIGHT) / 2)
        y += height
        if step is None:
            closing = lines_of(ending.split(), 84)
            kind = "fig-muted fig-alert" if ending_kind == " fig-hot" else "fig-muted"
            parts += [text(44, y + 26 + 20 * line, words, kind, "start") for line, words in enumerate(closing)]
            y += 26 + 20 * len(closing)
            continue
        title, reason = step
        reasons = lines_of(reason.split(), 84)
        below = 44 + 18 * len(reasons)
        parts += [
            arrow(name, 56, y + 6, 56, y + below - 4, "-accent"),
            text(80, y + 26, f"STEP {index + 1}", "fig-kicker", "start"),
            text(144, y + 26, title, "fig-mono" if mono_titles else "fig-label fig-strong", "start"),
        ]
        parts += [text(80, y + 48 + 18 * line, words, "fig-small", "start") for line, words in enumerate(reasons)]
        y += below
    svg(name, y, label, "\n".join(parts), STEPS_WIDTH)


def peano_reduction():
    second = "eq next(LEFT) plus RIGHT = next(LEFT plus RIGHT)"
    steps(
        "peano-reduction",
        "Two plus two reduced to four in three steps. Each step shows the equation that fits, what its variables stand for, and the term after the replacement. After the third step no equation fits.",
        [
            (changed("next(next(zero)) plus next(next(zero))"), (second, "fits the highlighted part: LEFT is next(zero), RIGHT is next(next(zero))")),
            ("next(" + changed("next(zero) plus next(next(zero))") + ")", (second, "fits the highlighted part: LEFT is zero, RIGHT is next(next(zero))")),
            ("next(next(" + changed("zero plus next(next(zero))") + "))", ("eq zero plus RIGHT = RIGHT", "fits the highlighted part: RIGHT is next(next(zero))")),
            ("next(next(next(next(zero))))", None),
        ],
        "No equation fits any part of this term, so it is the answer: four.",
    )


def account_path():
    steps(
        "account-path",
        "The four steps the search found from a balance of 100 to a balance of minus 50: both withdrawals are approved against the same 100, and then both are paid.",
        [
            ("balance(100) asked(70) asked(80)", ("crl [approve]", "AMOUNT is 70 and BALANCE is 100. The condition 70 &lt;= 100 holds, so the rule may fire.")),
            ("balance(100) asked(80) " + changed("approved(70)"), ("crl [approve]", "AMOUNT is 80. The balance is still 100, because nothing was paid yet, so 80 &lt;= 100 holds too.")),
            ("balance(100) approved(70) " + changed("approved(80)"), ("rl [pay]", "AMOUNT is 70. The rule takes it from the balance: 100 - 70.")),
            (changed("balance(30)") + " approved(80)", ("rl [pay]", "AMOUNT is 80. The rule has no condition, so it fires on a balance of 30: 30 - 80.")),
            (changed("balance(-50)"), None),
        ],
        "This state has the shape the search asked for: a balance below zero.",
        " fig-hot",
    )


def turing_run():
    steps(
        "turing-run",
        "The run of the machine on the tape 1 0 1 1: one equation adds a blank cell, the carry moves left over two ones, and the zero becomes one.",
        [
            ("&lt; 1 0 1 | carry | 1 | empty &gt;", ("eq &lt; LEFT | CONTROL | SYMBOL | empty &gt; = ... blank &gt;", "The tape to the right is empty, so the second equation adds a blank cell. This is no step of the machine.")),
            ("&lt; 1 0 1 | carry | 1 | " + changed("blank") + " &gt;", ("rl [carry-over-1]", "The head is on a 1 in the state carry: it writes 0, and steps left onto BESIDE, which is 1.")),
            ("&lt; 1 0 | carry | " + changed("1") + " | " + changed("0") + " blank &gt;", ("rl [carry-over-1]", "The head is on a 1 again: it writes 0, and steps left onto BESIDE, which is 0.")),
            ("&lt; 1 | carry | " + changed("0") + " | " + changed("0") + " 0 blank &gt;", ("rl [carry-into-0]", "The head is on a 0: it writes 1, and the control state becomes done.")),
            ("&lt; 1 | " + changed("done") + " | " + changed("1") + " | 0 0 blank &gt;", None),
        ],
        "No rule has the control state done on its left side, so the machine has halted. The tape reads 1 1 0 0.",
    )


def library_hole():
    steps(
        "library-hole",
        "The story of reservations R6 as states of the model: Anna borrows, Ben reserves, Anna returns, Ben gives the reservation up, and the book stays held for Ben.",
        [
            (facts("member(Member.anna) member(Member.ben) book(Shelf.onShelf)"), ("A member borrows the book.", "The rule member-borrows fires. Anna has the book.")),
            (facts("member(Member.anna) member(Member.ben) *book(lentTo(Member.anna))"), ("Another member reserves the book.", "The rule member-reserves fires. Ben has a reservation.")),
            (facts("member(Member.anna) member(Member.ben) book(lentTo(Member.anna)) *reserved(Member.ben)"), ("The member returns the book.", "The rule member-returns fires. Somebody waits, so the book is held for Ben.")),
            (facts("member(Member.anna) member(Member.ben) *book(heldFor(Member.ben)) reserved(Member.ben)"), ("The member gives the reservation up.", "The rule member-cancels fires. Ben no longer has a reservation, and nothing moves the book.")),
            (facts("member(Member.anna) member(Member.ben) *book(heldFor(Member.ben))"), None),
        ],
        "Broken: reservations:R6. The book is held for Ben, and Ben has no reservation.",
        " fig-hot",
        mono_titles=False,
        scenes=[library_scene("shelf"), library_scene(("lent", "anna")), library_scene(("lent", "anna"), reserved="ben"), library_scene(("held", "ben"), reserved="ben"), library_scene(("held", "ben"))],
    )


def library_break():
    steps(
        "library-break",
        "The story of lending L3 as states of the model: Anna borrows, Ben reserves, Anna returns, Anna asks for the held book and is turned away.",
        [
            (facts("member(Member.anna) member(Member.ben) book(Shelf.onShelf)"), ("A member borrows the book.", "The rule member-borrows fires. Anna has the book.")),
            (facts("member(Member.anna) member(Member.ben) *book(lentTo(Member.anna))"), ("Another member reserves the book.", "The rule member-reserves fires. Ben has a reservation.")),
            (facts("member(Member.anna) member(Member.ben) book(lentTo(Member.anna)) *reserved(Member.ben)"), ("The member returns the book.", "The rule member-returns fires. Somebody waits, so the book is held for Ben.")),
            (facts("member(Member.anna) member(Member.ben) *book(heldFor(Member.ben)) reserved(Member.ben)"), ("Another member asks for the held book.", "The rule member-asks-for-held-book fires. Anna asks for the book and is turned away.")),
            (facts("member(Member.anna) member(Member.ben) book(heldFor(Member.ben)) reserved(Member.ben) *refused(Member.anna)"), None),
        ],
        "Broken: lending:L3. Nobody has the book, Anna asked for it, and she did not get it.",
        " fig-hot",
        mono_titles=False,
        scenes=[library_scene("shelf"), library_scene(("lent", "anna")), library_scene(("lent", "anna"), reserved="ben"), library_scene(("held", "ben"), reserved="ben"), library_scene(("held", "ben"), reserved="ben", refused="anna")],
    )


def library_amendment():
    steps(
        "library-amendment",
        "Lending taken as written, with its statement L4 not amended: Anna borrows, Ben reserves, Anna returns, and the book goes back on the shelf although Ben has a reservation.",
        [
            (facts('without("lending:L4") member(Member.anna) member(Member.ben) book(Shelf.onShelf)'), ("A member borrows the book.", "The rule member-borrows fires. Anna has the book.")),
            (facts('without("lending:L4") member(Member.anna) member(Member.ben) *book(lentTo(Member.anna))'), ("Another member reserves the book.", "The rule member-reserves fires. Ben has a reservation.")),
            (facts('without("lending:L4") member(Member.anna) member(Member.ben) book(lentTo(Member.anna)) *reserved(Member.ben)'), ("The member returns the book.", "The rule member-returns fires. The fact without(\"lending:L4\") switches the override off, so the book is shelved as lending says.")),
            (facts('without("lending:L4") member(Member.anna) member(Member.ben) *book(Shelf.onShelf) reserved(Member.ben)'), None),
        ],
        "Broken: reservations:R3. The book is on the shelf while Ben has a reservation, so the change to lending:L4 is needed.",
        " fig-hot",
        mono_titles=False,
        scenes=[library_scene("shelf"), library_scene(("lent", "anna")), library_scene(("lent", "anna"), reserved="ben"), library_scene("shelf", reserved="ben")],
    )


def library_deadlock():
    steps(
        "library-deadlock",
        "The path that breaks the promise reservations R9: the book is held for Ben, Ben gives the reservation up, Anna is turned away, and then no rule can fire.",
        [
            (facts("member(Member.anna) member(Member.ben) book(Shelf.onShelf)"), ("A member borrows the book.", "The rule member-borrows fires. Anna has the book.")),
            (facts("member(Member.anna) member(Member.ben) *book(lentTo(Member.anna))"), ("Another member reserves the book.", "The rule member-reserves fires. Ben has a reservation.")),
            (facts("member(Member.anna) member(Member.ben) book(lentTo(Member.anna)) *reserved(Member.ben)"), ("The member returns the book.", "The rule member-returns fires. Somebody waits, so the book is held for Ben.")),
            (facts("member(Member.anna) member(Member.ben) *book(heldFor(Member.ben)) reserved(Member.ben)"), ("The member gives the reservation up.", "The rule member-cancels fires. Ben no longer has a reservation, and the book stays held.")),
            (facts("member(Member.anna) member(Member.ben) book(heldFor(Member.ben))"), ("Another member asks for the held book.", "The rule member-asks-for-held-book fires. Anna asks for the book and is turned away.")),
            (facts("member(Member.anna) member(Member.ben) book(heldFor(Member.ben)) *refused(Member.anna)"), None),
        ],
        "Deadlock: no rule fits this state, so it lasts forever. The book is held and is never collected: reservations:R9 is broken.",
        " fig-hot",
        mono_titles=False,
        scenes=[library_scene("shelf"), library_scene(("lent", "anna")), library_scene(("lent", "anna"), reserved="ben"), library_scene(("held", "ben"), reserved="ben"), library_scene(("held", "ben")), library_scene(("held", "ben"), refused="anna")],
    )


def gate_hole():
    steps(
        "gate-hole",
        "The story of gate G3 as states of the model: Anna pays, the gate opens for her, and Ben walks in without having paid.",
        [
            (facts("outside(Visitor.anna) outside(Visitor.ben) gate(Gate.shut)"), ("A visitor pays.", "The rule visitor-pays fires. Anna has paid, and the gate is open for Anna.")),
            (facts("outside(Visitor.anna) outside(Visitor.ben) *paid(Visitor.anna) *gate(openFor(Visitor.anna))"), ("A visitor walks in.", "The rule visitor-walks-in fires for any visitor outside. Ben is inside, and the gate is shut.")),
            (facts("outside(Visitor.anna) *inside(Visitor.ben) paid(Visitor.anna) *gate(Gate.shut)"), None),
        ],
        "Broken: gate:G3. Ben is inside, and Ben has not paid.",
        " fig-hot",
        mono_titles=False,
        scenes=[gate_scene(["anna", "ben"], [], None), gate_scene(["anna", "ben"], [], "anna", ["anna"]), gate_scene(["anna"], ["ben"], None, ["anna"])],
    )


def gate_loop():
    steps(
        "gate-loop",
        "The path that breaks the promise gate G7: Ben pays and walks in, and then Anna pays and the gate shuts again, which can repeat forever.",
        [
            (facts("outside(Visitor.anna) outside(Visitor.ben) gate(Gate.shut)"), ("A visitor pays.", "The rule visitor-pays fires. Anna has paid, and the gate is open for Anna.")),
            (facts("outside(Visitor.anna) outside(Visitor.ben) *paid(Visitor.anna) *gate(openFor(Visitor.anna))"), ("The gate shuts again.", "The rule gate-shuts-again fires before Anna walks in.")),
            (facts("outside(Visitor.anna) outside(Visitor.ben) paid(Visitor.anna) *gate(Gate.shut)"), ("A visitor pays.", "The rule visitor-pays fires. Ben has paid, and the gate is open for Ben.")),
            (facts("outside(Visitor.anna) outside(Visitor.ben) paid(Visitor.anna) *paid(Visitor.ben) *gate(openFor(Visitor.ben))"), ("A visitor walks in.", "The rule visitor-walks-in fires. Ben is inside, and the gate is shut.")),
            (facts("outside(Visitor.anna) *inside(Visitor.ben) paid(Visitor.anna) paid(Visitor.ben) *gate(Gate.shut)"), ("A visitor pays.", "The rule visitor-pays fires. Anna pays a second time, and the gate is open for Anna.")),
            (facts("outside(Visitor.anna) inside(Visitor.ben) paid(Visitor.anna) paid(Visitor.ben) *gate(openFor(Visitor.anna))"), ("The gate shuts again.", "The rule gate-shuts-again fires, and the model is back in the state before step 5.")),
            (facts("outside(Visitor.anna) inside(Visitor.ben) paid(Visitor.anna) paid(Visitor.ben) *gate(Gate.shut)"), None),
        ],
        "Steps 5 and 6 can repeat forever. Anna has paid, and she is never inside: gate:G7 is broken.",
        " fig-hot",
        mono_titles=False,
        scenes=[
            gate_scene(["anna", "ben"], [], None),
            gate_scene(["anna", "ben"], [], "anna", ["anna"]),
            gate_scene(["anna", "ben"], [], None, ["anna"]),
            gate_scene(["anna", "ben"], [], "ben", ["anna", "ben"]),
            gate_scene(["anna"], ["ben"], None, ["anna", "ben"]),
            gate_scene(["anna"], ["ben"], "anna", ["anna", "ben"]),
            gate_scene(["anna"], ["ben"], None, ["anna", "ben"]),
        ],
    )


def one_more():
    steps(
        "one-more",
        "oneMore of 3 worked out in two steps: the equation puts 3 in the place of NUMBER, and the built-in addition makes 4.",
        [
            (changed("oneMore(3)"), ("eq oneMore(NUMBER) = NUMBER + 1", "The left side fits when NUMBER stands for 3, so the right side is written with 3 in that place.")),
            (changed("3 + 1"), ("built-in addition", "The numbers come with the module NAT, which knows how to add.")),
            ("4", None),
        ],
        "No equation fits a plain number, so 4 is the answer.",
    )


def parked_cars():
    first = "eq parkedCars(parked(CAR) REST) = 1 + parkedCars(REST)"
    steps(
        "parked-cars",
        "The parked cars of a state with two parked cars counted in five steps: one car is taken out and counted, then the other, then the state without parked cars counts as zero, and the two additions make 2.",
        [
            (changed("parkedCars(parked(mini) parked(van) free(0))"), (first, "fits with CAR as mini. REST takes everything else: parked(van) free(0).")),
            ("1 + " + changed("parkedCars(parked(van) free(0))"), (first, "fits again, with CAR as van. REST takes free(0).")),
            ("1 + (1 + " + changed("parkedCars(free(0))") + ")", ("eq parkedCars(REST) = 0 [owise]", "No parked car is left, so the first equation does not fit, and the otherwise equation does.")),
            ("1 + (" + changed("1 + 0") + ")", ("built-in addition", "The inner sum is worked out first.")),
            (changed("1 + 1"), ("built-in addition", "Nothing but two numbers is left.")),
            ("2", None),
        ],
        "No equation fits a plain number, so 2 is the answer: two cars are parked.",
    )


def garage_sign():
    state = "outside(mini) outside(van) free(1)"
    steps(
        "garage-sign",
        "The sign of a garage with one free space worked out in six steps: the equation for sign gives an if, its condition is false, the else part is taken, the free spaces are looked up as 1, the number becomes text, and the two texts are joined.",
        [
            ([changed(f"sign({state})")], ("eq sign(REST) = if REST isFull then ... fi", "REST stands for the whole state, and the right side is written out with it.")),
            (["if", changed(f"({state}) isFull"), "then", '"Full"', "else", '"Spaces: "', "+", f"string(spaces({state}), 10)", "fi"], ("eq REST isFull = false [owise]", "The condition is worked out first. The state has no free(0), so the otherwise equation fits.")),
            ([changed("if false then"), '"Full"', changed("else"), '"Spaces: "', "+", f"string(spaces({state}), 10)", changed("fi")], ("built-in if", "The condition is false, so the whole if is replaced by what stands after else.")),
            (['"Spaces: "', "+", "string(" + changed(f"spaces({state})") + ", 10)"], ("eq spaces(free(SPACES) REST) = SPACES", "fits with SPACES as 1. REST takes the two cars outside.")),
            (['"Spaces: "', "+", changed("string(1, 10)")], ("built-in string", "The number 1 becomes the text \"1\", written in base 10.")),
            ([changed('"Spaces: " + "1"')], ("built-in +", "On two texts, + joins them.")),
            (['"Spaces: 1"'], None),
        ],
        "No equation fits a plain text, so this is the answer.",
    )


def garage_rewrite():
    steps(
        "garage-rewrite",
        "One step of rewrite on the garage: the rule drive-in fits with the mini and one free space, and the mini is parked.",
        [
            ("outside(mini) outside(van) free(1)", ("crl [drive-in]", "fits with CAR as mini and SPACES as 1. The condition 1 &gt; 0 holds. The van and its fact are left alone.")),
            ("outside(van) " + changed("parked(mini) free(0)"), None),
        ],
        "The limit of one rule is used up, so the machine stops and prints this state. It took the mini, and it could as well have taken the van.",
        scenes=[garage_scene(["mini", "van"], [], 1), garage_scene([None, "van"], ["mini"], 0)],
    )


def garage_search():
    name = "garage-search"
    wide = STEPS_WIDTH

    def state_card(x, y, words, scene, kind=""):
        return [card(x, y, 284, 118, kind), *scene(x + 17, y + 8), text(x + 142, y + 106, words, "fig-mono")]

    parts = [
        text(24, 34, "START", "fig-kicker", "start"),
        *state_card(178, 44, "outside(mini) outside(van) free(1)", garage_scene(["mini", "van"], [], 1)),
        arrow(name, 250, 168, 172, 226, "-accent"),
        arrow(name, 390, 168, 468, 226, "-accent"),
        text(176, 190, "drive-in", "fig-mono", "end"),
        text(176, 208, "CAR is mini", "fig-small", "end"),
        text(464, 190, "drive-in", "fig-mono", "start"),
        text(464, 208, "CAR is van", "fig-small", "start"),
    ]
    solutions = (
        (24, 1, "outside(van) " + changed("parked(mini) free(0)"), garage_scene([None, "van"], ["mini"], 0)),
        (332, 2, "outside(mini) " + changed("parked(van) free(0)"), garage_scene(["mini"], ["van"], 0)),
    )
    for x, number, words, scene in solutions:
        parts += state_card(x, 232, words, scene, " fig-done")
        parts += [text(x + 142, 376, f"SOLUTION {number}", "fig-kicker"), text(x + 142, 396, "It has free(0), so it is full.", "fig-small")]
    parts += [
        text(wide / 2, 432, "From each of the two, drive-out leads back to the start, so no new state turns up.", "fig-muted"),
        text(wide / 2, 452, "These three states are all there are, and in none of them are both cars parked.", "fig-muted"),
    ]
    svg(name, 476, "The three states of the garage with one space, each drawn with its cars: the start with both cars outside, and the two states with one car parked, which are the two solutions of the search for a full garage.", "\n".join(parts), wide)


def car(x, ground, name):
    """A car standing on the ground with its left end at x: the mini is low and blue, the van is tall and orange."""
    colour, cabin = ("fig-blue", f'<path class="fig-blue" d="M{x + 10} {ground - 18}l5 -9h14l6 9z"/>') if name == "mini" else ("fig-orange", f'<rect class="fig-orange" x="{x}" y="{ground - 30}" width="30" height="14" rx="3"/>')
    window = f'<rect class="fig-glass" x="{x + 16}" y="{ground - 25}" width="11" height="6" rx="1.5"/>' if name == "mini" else f'<rect class="fig-glass" x="{x + 4}" y="{ground - 27}" width="22" height="7" rx="1.5"/>'
    return [
        cabin,
        f'<rect class="{colour}" x="{x}" y="{ground - 19}" width="44" height="13" rx="4"/>',
        window,
        f'<circle class="fig-dark" cx="{x + 10}" cy="{ground - 5}" r="5"/><circle class="fig-dark" cx="{x + 34}" cy="{ground - 5}" r="5"/>',
        text(x + 22, ground + 13, name, "fig-tiny"),
    ]


def garage_scene(outside, parked, free):
    """The garage as a picture: the cars outside on the left, the building with its one space on the right, and its sign."""
    def draw(x, y):
        ground = y + 56
        parts = [
            f'<path class="fig-ground" d="M{x} {ground}H{x + SCENE_WIDTH}"/>',
            f'<path class="fig-wall" d="M{x + 160} {ground}V{y + 14}l38 -12l38 12V{ground}"/>',
            text(x + 198, y + 23, "free: " + str(free) if free else "full", "fig-tiny fig-strong"),
        ]
        for place, name in enumerate(outside):
            parts += car(x + 8 + place * 62, ground, name) if name else []
        for name in parked:
            parts += car(x + 176, ground, name)
        return parts
    return draw


def person(x, ground, name):
    return [
        f'<circle class="fig-dark" cx="{x}" cy="{ground - 34}" r="7"/>',
        f'<path class="fig-dark" d="M{x - 10} {ground}v-14a10 10 0 0 1 20 0v14z"/>',
        text(x, ground + 13, name, "fig-tiny"),
    ]


def book(x, y):
    return [f'<rect class="fig-blue" x="{x}" y="{y}" width="12" height="16" rx="2"/>', f'<path class="fig-glass" d="M{x + 3} {y + 4}h6v2h-6z"/>']


def library_scene(where, reserved=None, refused=None):
    """The library as a picture: the shelf, Anna and Ben, the one book where it is, and who has a reservation or was turned away."""
    def draw(x, y):
        ground = y + 56
        places = {"anna": x + 146, "ben": x + 214}
        parts = [
            f'<path class="fig-ground" d="M{x} {ground}H{x + SCENE_WIDTH}"/>',
            f'<path class="fig-wall" d="M{x + 8} {ground}V{y + 8}h44V{ground}M{x + 8} {y + 32}h44"/>',
            text(x + 24, ground + 13, "shelf", "fig-tiny"),
        ]
        parts += person(places["anna"], ground, "Anna") + person(places["ben"], ground, "Ben")
        kind, who = where if isinstance(where, tuple) else (where, None)
        if kind == "shelf":
            parts += book(x + 16, y + 16)
        if kind == "lent":
            parts += book(places[who] + 12, ground - 26)
        if kind == "held":
            parts += [f'<path class="fig-wall" d="M{x + 64} {ground}v-16h30v16"/>'] + book(x + 73, ground - 32)
            parts.append(text(x + 80, ground + 13, f"held for {who.capitalize()}", "fig-tiny fig-strong"))
        if reserved:
            parts.append(f'<rect class="fig-ticket" x="{places[reserved] - 26}" y="{y}" width="52" height="14" rx="3"/>')
            parts.append(text(places[reserved], y + 10.5, "reserved", "fig-tiny"))
        if refused:
            parts.append(text(places[refused], y + 10.5, "turned away", "fig-tiny fig-alert fig-strong"))
        return parts
    return draw


def gate_scene(outside, inside, open_for, paid=()):
    """The gate as a picture: the visitors outside on the left, the barrier in the middle, the visitors inside on the right, and a ticket over each one who paid."""
    def draw(x, y):
        ground = y + 56
        hinge = x + 140
        places = {**{name: x + 24 + 46 * place for place, name in enumerate(("anna", "ben")) if name in outside}, **{name: x + 226 - 46 * place for place, name in enumerate(inside)}}
        bar = f'<path class="fig-line-good" d="M{hinge} {ground - 24}L{hinge - 16} {ground - 52}"/>' if open_for else f'<path class="fig-bar-shut" d="M{hinge} {ground - 24}H{hinge - 38}"/>'
        parts = [
            f'<path class="fig-ground" d="M{x} {ground}H{x + SCENE_WIDTH}"/>',
            f'<rect class="fig-dark" x="{hinge - 3}" y="{ground - 30}" width="7" height="30" rx="2"/>',
            bar,
            text(hinge - 14, ground + 13, f"open for {open_for.capitalize()}" if open_for else "shut", "fig-tiny fig-strong"),
        ]
        for name, place in places.items():
            parts += person(place, ground, name.capitalize())
        for name in paid:
            parts.append(f'<rect class="fig-ticket" x="{places[name] - 16}" y="{y}" width="32" height="14" rx="3"/>')
            parts.append(text(places[name], y + 10.5, "paid", "fig-tiny"))
        return parts
    return draw


def said_by(x, y, part, statement, alert=False):
    return [text(x, y, part, "fig-tiny", "start"), text(x + 220, y, statement, "fig-tiny fig-alert fig-strong" if alert else "fig-tiny", "end")]


def request_row(name, x, y, request, answers):
    """A request and the status it is answered with. Two answers are two values for one request."""
    parts = [text(x, y + 21, request, "fig-mono", "start"), arrow(name, x + 124, y + 16, x + 150, y + 16, "-hot" if len(answers) > 1 else "")]
    for place, (status, statement, kind) in enumerate(answers):
        left = x + 156 + place * 56
        parts += [card(left, y, 48, 32, kind), text(left + 24, y + 21, status, "fig-mono"), text(left + 24, y + 46, statement, "fig-tiny")]
    return parts


def gate_screen():
    name = "gate-screen"
    wide = STEPS_WIDTH
    parts = []
    for x, title, kind in ((24, "WHILE THE GATE IS SHUT", ""), (332, "WHILE THE GATE IS OPEN", " fig-hot")):
        parts += [
            text(x, 34, title, "fig-kicker", "start"),
            card(x, 44, 284, 236, kind),
            f'<rect class="fig-chip" x="{x + 16}" y="60" width="252" height="134" rx="12"/>',
        ]
    shut, open_ = 24, 332
    parts += [
        *said_by(shut + 32, 80, "display", "gate:G4"),
        card(shut + 32, 86, 220, 40),
        text(shut + 142, 112, "Pay", "fig-label fig-strong"),
        *said_by(shut + 32, 146, "pay-button", "gate:G6"),
        f'<rect class="fig-blue" x="{shut + 32}" y="152" width="100" height="30" rx="8"/>',
        text(shut + 82, 172, "Pay now", "fig-on"),
        *request_row(name, shut + 16, 210, "POST /payments", [("200", "gate:G5", "")]),
        *said_by(open_ + 32, 80, "display", "gate:G4 and gate:G7", True),
        card(open_ + 32, 86, 220, 40, " fig-hot"),
        text(open_ + 87, 112, "Go", "fig-label fig-strong fig-alert"),
        f'<path class="fig-rule" d="M{open_ + 142} 92v28"/>',
        text(open_ + 197, 112, "Welcome", "fig-label fig-strong fig-alert"),
        *said_by(open_ + 32, 146, "pay-button", "gate:G6"),
        f'<rect class="fig-ghost fig-wall" x="{open_ + 32}" y="152" width="100" height="30" rx="8"/>',
        text(open_ + 82, 171, "hidden", "fig-tiny"),
        *request_row(name, open_ + 16, 210, "POST /payments", [("409", "gate:G5", "")]),
        text(wide / 2, 310, "CONFLICT  two values for label of screen display: gate:G4 against gate:G7", "fig-mono-small fig-alert fig-strong"),
        text(wide / 2, 334, "The display has one label, and while the gate is open two statements give it two.", "fig-muted"),
    ]
    svg(name, 356, "The screen of the gate drawn in its two states. While the gate is shut the display reads Pay, the pay button reads Pay now and paying answers 200. While the gate is open the display is given two labels, Go and Welcome, the pay button is hidden and paying answers 409.", "\n".join(parts), wide)


def library_screen():
    name = "library-screen"
    wide = STEPS_WIDTH
    parts = [
        text(24, 34, "THE BOOK PAGE WHILE THE BOOK IS HELD FOR BEN", "fig-kicker", "start"),
        card(24, 44, 284, 236),
        text(40, 68, "What the page shows", "fig-label fig-strong", "start"),
        f'<rect class="fig-chip" x="40" y="80" width="252" height="184" rx="12"/>',
        *book(56, 96),
        text(78, 109, "The book", "fig-label", "start"),
        text(56, 136, "slot book.action", "fig-tiny", "start"),
        text(276, 136, "one part may sit here", "fig-tiny", "end"),
        f'<rect class="fig-ghost fig-part-control" x="56" y="142" width="220" height="108" rx="8"/>',
        f'<rect class="fig-blue" x="72" y="156" width="88" height="30" rx="8"/>',
        text(116, 176, "Borrow", "fig-on"),
        text(172, 175, "lending:L5", "fig-tiny", "start"),
        card(72, 204, 88, 30, " fig-part-control"),
        text(116, 224, "Held", "fig-label fig-strong"),
        text(172, 223, "reservations:R7", "fig-tiny", "start"),
        card(332, 44, 284, 236, " fig-hot"),
        text(348, 68, "What the service answers", "fig-label fig-strong", "start"),
        text(348, 104, "POST /loans", "fig-mono", "start"),
        arrow(name, 394, 114, 394, 138, "-hot"),
        arrow(name, 514, 114, 514, 138, "-hot"),
    ]
    for x, status, statement, meaning in ((348, "201", "lending:L6", "nobody has the book"), (468, "409", "reservations:R8", "the book is held")):
        parts += [
            card(x, 144, 92, 44, " fig-hot"),
            text(x + 46, 172, status, "fig-mono fig-big"),
            text(x + 46, 208, statement, "fig-tiny fig-strong"),
            text(x + 46, 226, meaning, "fig-tiny"),
        ]
    parts += [
        text(474, 260, "One request cannot have two answers.", "fig-small fig-alert"),
        text(24, 310, "AMENDS    taken twice for slot book.action: lending:L5 against reservations:R7", "fig-mono-small fig-strong", "start"),
        text(24, 330, "The reservations spec says that its R7 changes L5, so Held takes the place of Borrow.", "fig-muted", "start"),
        text(24, 362, "CONFLICT  two values for status of request POST /loans: lending:L6 against reservations:R8", "fig-mono-small fig-alert fig-strong", "start"),
        text(24, 382, "Nothing says which statement wins, so this one is still to settle.", "fig-muted", "start"),
    ]
    svg(name, 404, "The book page of the library while the book is held for Ben. The slot book.action is given two parts, the Borrow button of lending L5 and the Held mark of reservations R7. The request POST /loans is answered with 201 by lending L6 and with 409 by reservations R8.", "\n".join(parts), wide)


SIDE_KINDS = {"": "", "same": " fig-done", "refused": " fig-hot", "none": " fig-ghost fig-hot"}


def side_height(side):
    caption, lines, _ = side
    return 20 + (18 if caption else 0) + 20 * len(lines)


def side_card(x, y, height, side):
    caption, lines, kind = side
    top = y + (height - side_height(side)) / 2 + 24
    parts = [card(x, y, 272, height, SIDE_KINDS[kind])]
    if caption:
        parts.append(text(x + 16, top - 2, caption, "fig-small", "start"))
        top += 18
    return parts + [text(x + 16, top + 20 * line, words, "fig-mono", "start") for line, words in enumerate(lines)]


def model_and_code(name, label, rows, ending):
    """A test told as two columns: what the model says on the left, what is done to the code on the right.
    A row is (left, link, right); a side is (caption, lines, kind) or None; a link is "calls", "same", "forbidden" or None."""
    parts = [text(24, 34, "THE MODEL SAYS", "fig-kicker", "start"), text(344, 34, "THE TEST DOES", "fig-kicker", "start")]
    y = 44
    for left, link, right in rows:
        height = max(side_height(side) for side in (left, right) if side)
        middle = y + height / 2
        parts += side_card(24, y, height, left) if left else []
        parts += side_card(344, y, height, right) if right else []
        if link == "calls":
            parts.append(arrow(name, 302, middle, 338, middle, "-accent"))
        if link == "forbidden":
            parts.append(arrow(name, 302, middle, 338, middle, "-hot"))
        if link == "same":
            parts.append(text(320, middle + 7, "=", "fig-big fig-good"))
        y += height + 12
    closing = lines_of(ending.split(), 84)
    parts += [text(24, y + 14 + 20 * line, words, "fig-muted", "start") for line, words in enumerate(closing)]
    svg(name, y + 14 + 20 * len(closing), label, "\n".join(parts), STEPS_WIDTH)


def call(words, kind=""):
    return (None, [words], kind)


def test_allowed_step():
    model_and_code(
        "test-allowed-step",
        "One test of an allowed step, as two columns. The start state of the model sets off openLibrary, each of the three steps of the path sets off one function, and at the start and at the end what readLibrary returns is compared with the state of the model.",
        [
            (("the start state", ['member(anna) member(ben)', 'book(onShelf)'], ""), "calls", call('openLibrary(["anna", "ben"])')),
            (("the start state, as plain values", ['member: ["anna", "ben"]', 'book: ["onShelf"]'], "same"), "same", ("readLibrary() returns", ['member: ["anna", "ben"]', 'book: ["onShelf"]'], "same")),
            (call("member-borrows(anna)"), "calls", call('borrowBook("anna")')),
            (call("member-reserves(ben, anna)"), "calls", call('reserveBook("ben")')),
            (call("member-returns(anna)"), "calls", call('returnBook("anna")')),
            (("the state after these three steps", ['book: [{ heldFor: "ben" }]', 'reserved: ["ben"]'], "same"), "same", ("readLibrary() returns", ['book: [{ heldFor: "ben" }]', 'reserved: ["ben"]'], "same")),
        ],
        "Each call takes its values from the model. The test passes when the code holds what the model expects, both at the start and after the last step.",
    )


def test_forbidden_call():
    model_and_code(
        "test-forbidden-call",
        "One test of a forbidden call, as two columns. The path member-borrows(anna) is replayed, readLibrary is called and its answer kept, borrowBook is called for ben although the model has no such step, and readLibrary is called again. The two answers must be equal.",
        [
            (("the start state", ['member(anna) member(ben)', 'book(onShelf)'], ""), "calls", call('openLibrary(["anna", "ben"])')),
            (call("member-borrows(anna)"), "calls", call('borrowBook("anna")')),
            (None, None, ("readLibrary() before the call", ['book: [{ lentTo: "anna" }]'], "same")),
            (("no step from this state", ["member-borrows(ben)"], "none"), "forbidden", ("the call the model forbids", ['borrowBook("ben")'], "refused")),
            (None, None, ("readLibrary() after the call", ['book: [{ lentTo: "anna" }]'], "same")),
        ],
        "The function may throw, return an error or do nothing. The test passes when the two answers of readLibrary are equal, so the forbidden call left the state as it was.",
    )


CHIP_KINDS = {"": "", "one": " fig-part-left", "bag": " fig-part-control fig-dashed", "none": " fig-ghost fig-part-control"}
LINK_KINDS = {"one": "-accent", "bag": "-warm", "fails": "-hot"}


def chip_row(chips, y):
    """Chips side by side from one left edge, so that a part of the pattern stands above what it takes; gives back the drawing and the middle of each chip."""
    widths = [len(plain(words)) * 7.8 + 28 for words, _ in chips]
    x = 112
    parts, middles = [], []
    for (words, kind), width in zip(chips, widths):
        parts.append(chip(round(x), y, round(width), words, CHIP_KINDS[kind]))
        middles.append(round(x + width / 2))
        x += width + 16
    return parts, middles


def matching(name, label, blocks):
    """What match does, drawn: the pattern above, the term below, and an arrow from each part of the pattern to what it takes.
    A block is one match command: its title, its pattern, its term, the arrows, and the lines of the answer."""
    parts = []
    y = 0
    for index, (title, pattern, term, links, answer, fits) in enumerate(blocks):
        if index:
            parts.append(f'<path class="fig-rule" d="M24 {y + 8}H{STEPS_WIDTH - 24}"/>')
            y += 16
        parts.append(text(24, y + 34, title, "fig-kicker", "start"))
        above, tops = chip_row(pattern, y + 50)
        below, bottoms = chip_row(term, y + 146)
        parts += above + below
        parts += [text(24, y + 75, "pattern", "fig-small", "start"), text(24, y + 171, "term", "fig-small", "start")]
        parts += [arrow(name, tops[start], y + 94, bottoms[end], y + 142, LINK_KINDS[kind]) for start, end, kind in links]
        parts += [text(112, y + 214 + 20 * line, words, "fig-mono" if fits else "fig-muted fig-alert", "start") for line, words in enumerate(answer)]
        y += 214 + 20 * len(answer)
    svg(name, y + 4, label, "\n".join(parts), STEPS_WIDTH)


CAR = changed("CAR")


def match_one():
    matching(
        "match-one",
        "The pattern parked CAR fits the term parked mini, with CAR standing for mini. It does not fit the term free 1.",
        [
            ("IT FITS", [(f"parked({CAR})", "one")], [("parked(" + changed("mini") + ")", "one")], [(0, 0, "one")], ["CAR --&gt; mini"], True),
            ("IT DOES NOT FIT", [(f"parked({CAR})", "one")], [("free(1)", "")], [(0, 0, "fails")], ["No match. The pattern asks for a parked car, and this fact is about free spaces."], False),
        ],
    )


def match_rest():
    matching(
        "match-rest",
        "The variable REST takes the facts the rest of the pattern left over: two facts in the first term, and the empty state nothing in the second.",
        [
            (
                "REST TAKES WHAT IS LEFT OVER",
                [(f"parked({CAR})", "one"), ("REST", "bag")],
                [("parked(" + changed("mini") + ")", "one"), ("outside(van)", "bag"), ("free(0)", "bag")],
                [(0, 0, "one"), (1, 1, "bag"), (1, 2, "bag")],
                ["CAR --&gt; mini", "REST --&gt; outside(van) free(0)"],
                True,
            ),
            (
                "NOTHING IS LEFT OVER",
                [(f"parked({CAR})", "one"), ("REST", "bag")],
                [("parked(" + changed("mini") + ")", "one"), ("nothing", "none")],
                [(0, 0, "one"), (1, 1, "bag")],
                ["CAR --&gt; mini", "REST --&gt; nothing"],
                True,
            ),
        ],
    )


def match_one_fact():
    one = (changed("ONE") + ":Fact", "one")
    matching(
        "match-one-fact",
        "A variable of sort Fact takes exactly one fact. With two facts left over the pattern does not fit, and with one left over it does.",
        [
            (
                "TWO FACTS ARE LEFT OVER",
                [(f"parked({CAR})", "one"), one],
                [("parked(" + changed("mini") + ")", "one"), ("outside(van)", ""), ("free(0)", "")],
                [(0, 0, "one"), (1, 1, "fails"), (1, 2, "fails")],
                ["No match. ONE can stand for one fact only, and two are left over."],
                False,
            ),
            (
                "ONE FACT IS LEFT OVER",
                [(f"parked({CAR})", "one"), one],
                [("parked(" + changed("mini") + ")", "one"), (changed("free(0)"), "one")],
                [(0, 0, "one"), (1, 1, "one")],
                ["CAR --&gt; mini", "ONE:Fact --&gt; free(0)"],
                True,
            ),
        ],
    )


def match_two_ways():
    pattern = [(f"parked({CAR})", "one"), ("REST", "bag")]
    matching(
        "match-two-ways",
        "With two parked cars in the term the pattern fits in two ways: CAR stands for mini and REST takes the van, or CAR stands for van and REST takes the mini.",
        [
            (
                "MATCHER 1",
                pattern,
                [("parked(" + changed("mini") + ")", "one"), ("parked(van)", "bag"), ("free(0)", "bag")],
                [(0, 0, "one"), (1, 1, "bag"), (1, 2, "bag")],
                ["CAR --&gt; mini", "REST --&gt; parked(van) free(0)"],
                True,
            ),
            (
                "MATCHER 2",
                pattern,
                [("parked(mini)", "bag"), ("parked(" + changed("van") + ")", "one"), ("free(0)", "bag")],
                [(0, 1, "one"), (1, 0, "bag"), (1, 2, "bag")],
                ["CAR --&gt; van", "REST --&gt; parked(mini) free(0)"],
                True,
            ),
        ],
    )


def match_same_name():
    other = changed("OTHER") + ":Car"
    matching(
        "match-same-name",
        "A variable used twice must stand for the same car both times, so parked CAR outside CAR does not fit a state where the mini is parked and the van is outside. With a second variable, OTHER, it fits.",
        [
            (
                "THE SAME NAME TWICE",
                [(f"parked({CAR})", "one"), (f"outside({CAR})", "one"), ("REST", "bag")],
                [("parked(" + changed("mini") + ")", "one"), ("outside(van)", ""), ("free(0)", "bag")],
                [(0, 0, "one"), (1, 1, "fails"), (2, 2, "bag")],
                ["No match. CAR stands for mini in the first fact, and the car outside is the van."],
                False,
            ),
            (
                "TWO NAMES",
                [(f"parked({CAR})", "one"), (f"outside({other})", "one"), ("REST", "bag")],
                [("parked(" + changed("mini") + ")", "one"), ("outside(" + changed("van") + ")", "one"), ("free(0)", "bag")],
                [(0, 0, "one"), (1, 1, "one"), (2, 2, "bag")],
                ["CAR --&gt; mini", "OTHER:Car --&gt; van", "REST --&gt; free(0)"],
                True,
            ),
        ],
    )


def account_search():
    name = "account-search"
    width, height = 184, 48
    states = {
        0: (380, 28, "balance 100", "asked 70, asked 80"),
        1: (250, 116, "balance 100", "asked 80, approved 70"),
        2: (510, 116, "balance 100", "asked 70, approved 80"),
        4: (112, 204, "balance 30", "asked 80"),
        3: (380, 204, "balance 100", "approved 70, approved 80"),
        5: (648, 204, "balance 20", "asked 70"),
        6: (250, 292, "balance 30", "approved 80"),
        7: (510, 292, "balance 20", "approved 70"),
        8: (380, 380, "balance -50", "nothing else"),
    }
    arcs = [(0, 1, "approve"), (0, 2, "approve"), (1, 3, "approve"), (1, 4, "pay"), (2, 3, "approve"), (2, 5, "pay"), (3, 6, "pay"), (3, 7, "pay"), (6, 8, "pay"), (7, 8, "pay")]
    reported = {(0, 1), (1, 3), (3, 6), (6, 8)}
    parts = []
    for source, target, rule in arcs:
        x1, y1 = states[source][0], states[source][1] + height
        x2, y2 = states[target][0], states[target][1]
        kind = "-hot" if (source, target) in reported else ""
        towards_left = (x1 + x2) / 2 < 380
        parts += [
            arrow(name, x1 + (x2 - x1) * 0.25, y1 + 3, x2 - (x2 - x1) * 0.25, y2 - 3, kind),
            text((x1 + x2) / 2 + (-14 if towards_left else 14), (y1 + y2) / 2 + 4, rule, "fig-small", "end" if towards_left else "start"),
        ]
    for number, (x, y, balance, facts) in states.items():
        kind = " fig-hot" if number == 8 else ""
        parts += [
            card(x - width / 2, y, width, height, kind),
            text(x - width / 2 + 12, y + 20, balance, "fig-label fig-strong", "start"),
            text(x + width / 2 - 12, y + 20, f"state {number}", "fig-small", "end"),
            text(x - width / 2 + 12, y + 38, facts, "fig-mono-small", "start"),
        ]
    parts += [
        text(112, 272, "stuck: 80 is more than 30", "fig-small"),
        text(648, 272, "stuck: 70 is more than 20", "fig-small"),
        text(486, 408, "the state the search asked for", "fig-small fig-alert", "start"),
        '<path class="fig-line-hot" d="M28 44h28"/>',
        text(64, 48, "the path the machine reports", "fig-small", "start"),
    ]
    svg(name, 452, "All nine states the account can reach. Five steps of approve and pay lead from a balance of 100 to a balance of minus 50.", "\n".join(parts))


def turing_machine():
    name = "turing-machine"
    cells = [("", " fig-ghost"), ("1", " fig-part-left"), ("0", " fig-part-left"), ("1", " fig-part-left"), ("1", " fig-part-head"), ("", " fig-ghost"), ("", " fig-ghost")]
    parts = []
    for index, (symbol, kind) in enumerate(cells):
        x = 188 + index * 56
        parts += [f'<rect class="fig-card{kind}" x="{x}" y="52" width="48" height="48" rx="6"/>', text(x + 24, 83, symbol, "fig-mono fig-big")]
    parts += [
        text(324, 38, "tape to the left", "fig-small"),
        text(436, 38, "under the head", "fig-small"),
        text(548, 38, "tape to the right", "fig-small"),
        '<path class="fig-tip-warm" d="M436 104l10 14h-20z"/>',
        '<rect class="fig-card fig-part-control" x="386" y="118" width="100" height="34" rx="8"/>',
        text(436, 140, "carry", "fig-mono"),
        text(374, 140, "control state", "fig-small", "end"),
    ]
    pieces = [(150, "&lt;", ""), (230, "1 0 1", "left"), (300, "|", ""), (370, "carry", "control"), (440, "|", ""), (490, "1", "head"), (540, "|", ""), (610, "empty", "right"), (680, "&gt;", "")]
    names = {"left": "tape to the left", "control": "control state", "head": "under the head", "right": "tape to the right"}
    spans = {"left": 34, "control": 34, "head": 12, "right": 34}
    for x, piece, part in pieces:
        parts.append(text(x, 216, piece, "fig-mono fig-big"))
        if part:
            parts += [
                f'<path class="fig-under-{part}" d="M{x - spans[part]} 228h{2 * spans[part]}"/>',
                text(x, 250, names[part], "fig-small"),
            ]
    svg(name, 276, "A tape with the head on one cell and a control state, and below it the same moment written as one term with four parts.", "\n".join(parts))


def chip(x, y, w, words, kind="", words_kind="fig-mono"):
    return card(x, y, w, 40, kind) + text(x + w / 2, y + 25, words, words_kind)


def soup_matching():
    name = "soup-matching"
    parts = [
        text(24, 42, "THE STATE", "fig-kicker", "start"),
        text(74, 92, "{", "fig-mono fig-big"),
        chip(92, 66, 176, "member(Member.anna)", " fig-part-control"),
        chip(292, 66, 176, "book(Shelf.onShelf)", " fig-part-left"),
        chip(492, 66, 176, "member(Member.ben)", " fig-part-control"),
        text(686, 92, "}", "fig-mono fig-big"),
        arrow(name, 380, 172, 380, 112, "-accent"),
        text(396, 146, "fits this fact, wherever it stands", "fig-small", "start"),
        text(24, 202, "THE PATTERN", "fig-kicker", "start"),
        chip(292, 176, 176, "book(Shelf.onShelf)", " fig-part-left"),
        chip(492, 176, 176, "SOUP", " fig-part-control fig-dashed"),
        text(580, 238, "takes the two facts left over", "fig-small"),
    ]
    svg(name, 258, "A state of three facts. The pattern names the book fact, and the variable SOUP takes the two member facts left over.", "\n".join(parts))


def library_contradiction():
    name = "library-contradiction"
    steps = [("Anna borrows", "the book."), ("Ben reserves", "the book."), ("Anna returns it.", "It is kept for Ben."), ("Someone else", "asks for the book.")]
    parts = []
    for index, (first, second) in enumerate(steps):
        x = 24 + index * 184
        parts += [
            card(x, 24, 160, 72),
            text(x + 16, 46, str(index + 1), "fig-kicker", "start"),
            text(x + 16, 66, first, "fig-label", "start"),
            text(x + 16, 84, second, "fig-label", "start"),
        ]
        if index:
            parts.append(arrow(name, x - 22, 60, x - 2, 60))
    parts += [
        f'<path class="fig-line" d="M656 96V124H236V152" marker-end="url(#{name}-tip)"/>',
        arrow(name, 524, 124, 524, 152),
        text(380, 118, "at that moment", "fig-small"),
    ]
    for x, spec, reason, verdict, kind in (
        (104, "LENDING SAYS", "Nobody has the book,", "so the member gets it.", " fig-done"),
        (392, "RESERVATIONS SAYS", "The book is held for Ben,", "so the member is turned away.", " fig-hot"),
    ):
        parts += [
            card(x, 156, 264, 88, kind),
            text(x + 16, 180, spec, "fig-kicker", "start"),
            text(x + 16, 204, reason, "fig-label", "start"),
            text(x + 16, 224, verdict, "fig-label fig-strong", "start"),
        ]
    parts.append(text(380, 276, "Both cannot be true of the same member at the same moment.", "fig-small fig-alert"))
    svg(name, 298, "Four steps lead to a moment in which the lending spec says a member gets the book and the reservations spec says the member is turned away.", "\n".join(parts))


def drift():
    name = "drift"
    parts = []
    rows = [
        (44, "IN STEP", "The gate closes after 5 minutes.", "a6415128", "the same hash", ""),
        (176, "DRIFTED", 'The gate closes after <tspan class="fig-alert fig-strong">10</tspan> minutes.', "2d7ab2c8", "no longer the same", "-hot"),
    ]
    for y, state, sentence, hashed, verdict, kind in rows:
        drifted = bool(kind)
        parts += [
            text(24, y - 10, state, "fig-kicker", "start"),
            card(24, y, 296, 76),
            text(40, y + 24, "spec.md", "fig-small", "start"),
            text(40, y + 48, sentence, "fig-mono", "start"),
            text(40, y + 66, f"hash of these words: {hashed}", "fig-small fig-alert" if drifted else "fig-small", "start"),
            card(440, y, 296, 76, " fig-hot" if drifted else ""),
            text(456, y + 24, "spec.maude", "fig-small", "start"),
            text(456, y + 48, "*** @stmt G3 @a6415128", "fig-mono", "start"),
            text(456, y + 66, "the rule under it still says 5" if drifted else "the rule under it says 5", "fig-small", "start"),
            f'<path class="fig-line{kind or "-accent"}" d="M328 {y + 38}H432"{" stroke-dasharray=\"5 5\"" if drifted else ""}/>',
            text(380, y + 28, verdict, "fig-small fig-alert" if drifted else "fig-small"),
        ]
    svg(name, 276, "A tag in the model cites the hash of its sentence. When a word of the sentence changes, its hash changes and the tag no longer matches.", "\n".join(parts))


def sorts_and_subsorts():
    name = "sorts-and-subsorts"
    parts = [
        card(24, 48, 172, 184),
        text(40, 74, "CAR", "fig-kicker", "start"),
        chip(48, 92, 124, "mini"),
        chip(48, 148, 124, "van"),
        card(308, 24, 428, 232),
        text(324, 50, "STATE", "fig-kicker", "start"),
        card(324, 64, 196, 176, " fig-part-left fig-chip"),
        text(340, 90, "FACT", "fig-kicker", "start"),
        chip(344, 108, 156, "parked(mini)"),
        chip(344, 164, 156, "free(1)"),
        chip(540, 108, 180, "nothing"),
        chip(540, 164, 180, "parked(mini) free(1)"),
        text(630, 228, "two facts side by side", "fig-small"),
        arrow(name, 200, 128, 340, 128, "-accent"),
        text(252, 118, "parked", "fig-mono fig-accent"),
        text(252, 150, "makes a fact", "fig-small"),
        text(252, 166, "about a car", "fig-small"),
    ]
    svg(name, 280, "The sort Fact drawn inside the sort State, and the sort Car apart from both. The operator parked leads from a car to a fact.", "\n".join(parts))

for draw in (equation_and_rule, term_tree, peano_reduction, account_path, turing_run, library_hole, library_break, library_amendment, library_deadlock, gate_hole, gate_loop, gate_screen, library_screen, test_allowed_step, test_forbidden_call, one_more, parked_cars, garage_sign, garage_rewrite, garage_search, match_one, match_rest, match_one_fact, match_two_ways, match_same_name, account_search, turing_machine, soup_matching, library_contradiction, drift, sorts_and_subsorts):
    draw()
