import {
  askForHeldBook,
  borrowBook,
  cancelReservation,
  collectBook,
  openLibrary,
  readLibrary,
  reserveBook,
  returnBook,
} from "../../../examples/tutorials/library-settled/library.js";
import { LIBRARY } from "./run-cases.js";

export { LIBRARY };

export const TABLE = {
  start: openLibrary,
  "member-borrows": borrowBook,
  "member-reserves": reserveBook,
  "member-returns": returnBook,
  "member-cancels": cancelReservation,
  "holder-collects": collectBook,
  "member-asks-for-held-book": askForHeldBook,
};

const { "member-reserves": _reserving, ...others } = TABLE;

export const TABLE_WITHOUT_RESERVING = others;

export const readWithoutRefused = () => {
  const { refused: _unread, ...read } = readLibrary();

  return read;
};
