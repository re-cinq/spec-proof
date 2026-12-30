import { testModel } from "@re-cinq/spec-proof/vitest";
import { LIBRARY } from "./library-model.js";
import { cancelReservation, readLibrary, reserveBook, returnBook, TRUSTING_TABLE } from "./trusting-library.js";

/** The mutant: a returned book goes back on the shelf although a member waits for it. */
const returnToShelf = (member: string): void => {
  const [waiting] = readLibrary().reserved;

  if (waiting === undefined) {
    returnBook(member);

    return;
  }
  cancelReservation(waiting);
  returnBook(member);
  reserveBook(waiting);
};

testModel(LIBRARY, { ...TRUSTING_TABLE, "member-returns": returnToShelf }, readLibrary);
