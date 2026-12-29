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


def svg(name, height, label, body):
    tips = "".join(
        f'<marker id="{name}-tip{suffix}" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto-start-reverse">'
        f'<path class="fig-tip{suffix}" d="M0 0 10 5 0 10z"/></marker>'
        for suffix in ("", "-accent", "-hot")
    )
    document = (
        f'<svg xmlns="http://www.w3.org/2000/svg" class="fig" viewBox="0 0 {WIDTH} {height}" role="img" aria-label="{label}">\n'
        f"<style>{STYLE}</style>\n<defs>{tips}</defs>\n"
        f'<rect class="fig-panel" width="{WIDTH}" height="{height}" rx="20"/>\n'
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


def peano_reduction():
    name = "peano-reduction"
    hot = '<tspan class="fig-accent">{}</tspan>'
    rows = [
        ("start", hot.format("next(next(zero)) plus next(next(zero))"), "second equation"),
        ("step 1", "next(" + hot.format("next(zero) plus next(next(zero))") + ")", "second equation"),
        ("step 2", "next(next(" + hot.format("zero plus next(next(zero))") + "))", "first equation"),
        ("step 3", "next(next(next(next(zero))))", None),
    ]
    parts = []
    for index, (step, term, equation) in enumerate(rows):
        y = 24 + index * 70
        last = equation is None
        parts += [
            card(170, y, 420, 40, " fig-done" if last else ""),
            text(380, y + 25, term, "fig-mono"),
            text(154, y + 25, step, "fig-muted", "end"),
        ]
        if last:
            parts.append(text(606, y + 25, "nothing fits: four", "fig-muted", "start"))
            continue
        parts += [arrow(name, 380, y + 44, 380, y + 66, "-accent"), text(396, y + 60, equation, "fig-muted", "start")]
    svg(name, 298, "Two plus two reduced to four in three replacements. The part an equation fits is highlighted at each step.", "\n".join(parts))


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

for draw in (equation_and_rule, term_tree, peano_reduction, account_search, turing_machine, soup_matching, library_contradiction, drift, sorts_and_subsorts):
    draw()
