import { describe, expect, it } from "vitest";
import { checkSpec } from "./check-spec.js";
import { reportText } from "./report-text.js";

const report = checkSpec({ checkFile: "examples/library/check.maude", module: "LIBRARY-CHECK" });
const judged = (subject: string, pass: string) =>
  report.judgements.find((judgement) => judgement.subject === subject && judgement.pass === pass);

describe("checkSpec on the library example", () => {
  it("gives every scenario, saying, statement, amendment and promise of reservations one verdict", () => {
    expect(report.judgements.map(({ pass, verdict, subject }) => `${pass} ${verdict} ${subject}`)).toEqual([
      "scenarios ok a borrowed book is with its borrower",
      "scenarios ok a returned book with a reservation is held",
      "rules ok holder-collects",
      "rules ok member-asks-for-held-book",
      "rules ok member-borrows",
      "rules ok member-cancels",
      "rules ok member-reserves",
      "rules ok member-returns",
      "agreement amends taken twice for slot book.action of screen borrow: lending:L5 against reservations:R7",
      "agreement conflict two values for status of request POST /loans: lending:L6 against reservations:R8",
      "holes breaks lending:L3",
      "holes amends lending:L4",
      "holes ok reservations:R3",
      "holes hole reservations:R6",
      "amendments needed lending:L4",
      "amendments needed lending:L5",
      "promises hole reservations:R9",
    ]);
  });

  it("counts 4 to settle: the conflict on POST /loans, lending:L3 broken, and the holes in R6 and R9", () => {
    expect(report).toMatchObject({ checked: "reservations", toSettle: 4, walked: [{ start: "library", states: 36 }] });
  });

  it("names reservations:R3 as what amends lending:L4, with the three rules that reach a held book", () => {
    expect(judged("lending:L4", "holes")).toMatchObject({
      by: "reservations:R3",
      start: "library",
      path: ["member-borrows", "member-reserves", "member-returns"],
      reaches: "member(Member.anna) member(Member.ben) book(heldFor(Member.ben)) reserved(Member.ben)",
    });
  });

  it("tells the hole in reservations:R6 as a story ending with the broken statement", () => {
    expect(judged("reservations:R6", "holes")?.story?.at(-1)).toBe(
      "Broken: reservations:R6, a held book is held for a member who still has a reservation.",
    );
  });

  it("finds lending:L4 needed because the return as written puts a reserved book back on the shelf", () => {
    expect(judged("lending:L4", "amendments")).toMatchObject({
      detail: "as written it breaks reservations:R3",
      reaches: 'without("lending:L4") member(Member.anna) member(Member.ben) book(Shelf.onShelf) reserved(Member.ben)',
    });
  });

  it("shows the promise reservations:R9 stuck in a deadlock after the reservation is given up", () => {
    expect(judged("reservations:R9", "promises")).toMatchObject({
      path: ["member-borrows", "member-reserves", "member-returns", "member-cancels", "member-asks-for-held-book", "deadlock"],
      reaches: "member(Member.anna) member(Member.ben) book(heldFor(Member.ben)) refused(Member.anna)",
    });
  });

  it("prints the report ending with 4 to settle", () => {
    expect(reportText(report).at(-1)).toBe("4 to settle");
  });
});

describe("checkSpec on the room fixture", () => {
  it("calls its own room-floods dead and leaves out lamp-breaks, the rule of an older spec that never fires here", () => {
    const room = checkSpec({ checkFile: "src/check/fixtures/room.maude", module: "ROOM-CHECK" });

    expect(room.judgements.filter(({ pass }) => pass === "rules").map(({ verdict, subject }) => `${verdict} ${subject}`)).toEqual([
      "dead room-floods",
      "ok room-opens",
    ]);
  });
});

describe("checkSpec on the door fixture", () => {
  const door = checkSpec({ checkFile: "src/check/fixtures/door.maude", module: "DOOR-CHECK" });

  it("fails the example, calls door-locks dead and the amendment of hall:H1 unneeded, and keeps door:D1 and the promise door:D2", () => {
    expect(door.judgements.map(({ pass, verdict, subject }) => `${pass} ${verdict} ${subject}`)).toEqual([
      "scenarios fails an open door is shut",
      "rules dead door-locks",
      "rules ok door-opens",
      "holes ok door:D1",
      "amendments unneeded hall:H1",
      "promises ok door:D2",
    ]);
  });

  it("counts 3 to settle", () => {
    expect(door.toSettle).toBe(3);
  });

  it("refuses DOOR-NOWHERE, a check module with no start", () => {
    expect(() => checkSpec({ checkFile: "src/check/fixtures/door-nowhere.maude", module: "DOOR-NOWHERE" })).toThrow(
      new Error('DOOR-NOWHERE states no start("<name>") to search from'),
    );
  });

  it("refuses DEEP-CHECK, whose statement well:W1 never stops unfolding", () => {
    expect(() => checkSpec({ checkFile: "src/check/fixtures/deep.maude", module: "DEEP-CHECK" })).toThrow(
      new Error("Maude stopped before it answered everything asked of deep.maude: an equation of the model may never stop unfolding"),
    );
  });
});

describe("checkSpec on the hidden fixture", () => {
  it("finds the kernel that hidden.maude loads by the name spec-proof.maude", () => {
    expect(checkSpec({ checkFile: "src/check/fixtures/hidden.maude", module: "HIDDEN-CHECK" }).walked).toEqual([
      { start: "open page", states: 1 },
    ]);
  });

  it("reports a conflict when page:P1 hides the part save and page:P2 shows its label", () => {
    const hidden = checkSpec({ checkFile: "src/check/fixtures/hidden.maude", module: "HIDDEN-CHECK" });

    expect(hidden.judgements.map(({ pass, verdict, subject }) => `${pass} ${verdict} ${subject}`)).toEqual([
      "agreement conflict two values for presence of screen save: page:P1 against page:P2",
    ]);
  });
});

describe("checkSpec on the shop fixture", () => {
  const shop = checkSpec({ checkFile: "src/check/fixtures/shop.maude", module: "SHOP-CHECK" });

  it("walks the 2 states of a shop that has no statement to hold", () => {
    expect(shop.walked).toEqual([{ start: "open shop", states: 2 }]);
  });

  it("reports a part within a hidden toolbar, 403 for a guest against 200 for all, and a close button in a closed shop", () => {

    expect(shop.judgements.map(({ pass, verdict, subject }) => `${pass} ${verdict} ${subject}`)).toEqual([
      "rules ok shop-closes",
      "agreement conflict cannot happen for action shop-closes of screen close: shop:S5",
      "agreement conflict two values for presence of screen toolbar: shop:S1 against shop:S2",
      "agreement conflict two values for status of request GET /orders as guest: shop:S3 against shop:S4",
    ]);
  });
});


describe("checkSpec on a check that loads the pantry spec and includes only the kitchen", () => {
  it("judges kitchen:K1 and none of pantry:P1, pantry:P2 and pantry:P3", () => {
    const aside = checkSpec({ checkFile: "src/check/fixtures/aside.maude", module: "ASIDE-CHECK" });

    expect(aside.judgements.map(({ pass, verdict, subject }) => `${pass} ${verdict} ${subject}`)).toEqual(["holes ok kitchen:K1"]);
  });
});
