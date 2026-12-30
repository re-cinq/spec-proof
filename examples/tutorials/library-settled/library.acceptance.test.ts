import { testModel } from "@re-cinq/spec-proof/vitest";
import {
  askForHeldBook,
  borrowBook,
  cancelReservation,
  collectBook,
  openLibrary,
  readLibrary,
  reserveBook,
  returnBook,
} from "./library.js";

testModel(
  { checkFile: "examples/tutorials/library-settled/check.maude", module: "LIBRARY-SETTLED-CHECK" },
  {
    start: openLibrary,
    "member-borrows": borrowBook,
    "member-reserves": reserveBook,
    "member-returns": returnBook,
    "member-cancels": cancelReservation,
    "holder-collects": collectBook,
    "member-asks-for-held-book": askForHeldBook,
  },
  readLibrary,
);
