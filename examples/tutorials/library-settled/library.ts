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

const isLentTo = (member: string): boolean => typeof book === "object" && "lentTo" in book && book.lentTo === member;

const isLentToAnother = (member: string): boolean => typeof book === "object" && "lentTo" in book && book.lentTo !== member;

const isHeldForAnother = (member: string): boolean => typeof book === "object" && "heldFor" in book && book.heldFor !== member;

export const borrowBook = (member: string): void => {
  if (book === "onShelf") {
    book = { lentTo: member };
  }
};

export const reserveBook = (member: string): void => {
  if (isLentToAnother(member) && reservedBy.length === 0) {
    reservedBy = [member];
  }
};

export const returnBook = (member: string): void => {
  const [waiting] = reservedBy;

  if (isLentTo(member)) {
    book = waiting === undefined ? "onShelf" : { heldFor: waiting };
  }
};

export const cancelReservation = (member: string): void => {
  dropReservation(member);
  if (isHeldFor(member)) {
    book = "onShelf";
  }
};

export const collectBook = (member: string): void => {
  if (isHeldFor(member)) {
    book = { lentTo: member };
    dropReservation(member);
  }
};

export const askForHeldBook = (member: string): void => {
  if (isHeldForAnother(member) && !turnedAway.includes(member)) {
    turnedAway = [...turnedAway, member];
  }
};
