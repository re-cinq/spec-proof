import { testModel } from "@re-cinq/spec-proof/vitest";
import { cancelReservation, readLibrary, reserveBook, returnBook } from "../../../examples/tutorials/library-settled/library.js";
import { LIBRARY, TABLE } from "./library-model.js";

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

testModel(LIBRARY, { ...TABLE, "member-returns": returnToShelf }, readLibrary);
