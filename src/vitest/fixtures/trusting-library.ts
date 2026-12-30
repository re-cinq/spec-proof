/** The library as it was before it refused anything: every function trusts its caller, so a forbidden call goes through. */
type Book = "onShelf" | { lentTo: string } | { heldFor: string };

let enrolled: string[] = [];
let book: Book = "onShelf";
let reservedBy: string[] = [];
let turnedAway: string[] = [];

const isHeldFor = (member: string): boolean => typeof book === "object" && "heldFor" in book && book.heldFor === member;

const dropReservation = (member: string): void => {
  reservedBy = reservedBy.filter((waiting) => waiting !== member);
};

export const openLibrary = (members: string[]): void => {
  enrolled = [...members];
  book = "onShelf";
  reservedBy = [];
  turnedAway = [];
};

export const readLibrary = () => ({ member: enrolled, book: [book], reserved: reservedBy, refused: turnedAway });

export const borrowBook = (member: string): void => {
  book = { lentTo: member };
};

export const reserveBook = (member: string): void => {
  reservedBy = [member];
};

export const returnBook = (_member: string): void => {
  const [waiting] = reservedBy;

  book = waiting === undefined ? "onShelf" : { heldFor: waiting };
};

export const cancelReservation = (member: string): void => {
  dropReservation(member);
  if (isHeldFor(member)) {
    book = "onShelf";
  }
};

export const collectBook = (member: string): void => {
  book = { lentTo: member };
  dropReservation(member);
};

export const askForHeldBook = (member: string): void => {
  turnedAway = [...turnedAway, member];
};

export const TRUSTING_TABLE = {
  start: openLibrary,
  "member-borrows": borrowBook,
  "member-reserves": reserveBook,
  "member-returns": returnBook,
  "member-cancels": cancelReservation,
  "holder-collects": collectBook,
  "member-asks-for-held-book": askForHeldBook,
};
