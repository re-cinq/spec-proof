export const SHELVES = { checkFile: "src/vitest/fixtures/shelves.maude", module: "SHELVES-CHECK" };

let enrolled: string[] = [];
let waiting: string[] = [];

const start = (members: string[], reserved: string[]): void => {
  enrolled = members;
  waiting = reserved;
};

const leave = (member: string): void => {
  enrolled = enrolled.filter((one) => one !== member);
};

export const SHELVES_TABLE = { start, "member-leaves": leave };

/** A reader that does not return reserved while `dropped` holds for the queue. */
export const readShelvesDropping = (dropped: (queue: string[]) => boolean) =>
  function read() {
    return dropped(waiting) ? { member: enrolled } : { member: enrolled, reserved: waiting };
  };
