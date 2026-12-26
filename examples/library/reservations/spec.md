# Reservations

A member reserves the book while another member has it. Builds on [lending](../lending/spec.md).

## R: Reserving

- A member reserves the book while another member has it; one reservation at a time.
- A member gives a reservation up.
- A returned book with a reservation is held for the member who reserved it.
- The member the book is held for collects it.
- Another member who asks for a held book is turned away.
- A held book is held for a member who still has a reservation.
- The book page shows Held while the book is held.
- Asking for a held book answers 409.
- A held book is collected in the end.
- The librarian is told by email when a book is held.
