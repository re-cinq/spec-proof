# Expiry

A request that nobody answers runs out. Builds on [requests](../requests/spec.md).

## E: Running out

- A request that waits for approval expires after 2 steps of the clock.
- A request never expires before it has waited 2 steps of the clock.
- An expired request cannot be approved.
- The requester files an expired request again, and it waits for approval anew.
- Once a request has waited 1 step of the clock, the request page shows its state as Expiring instead of Waiting.
- The request page shows a Renew button in the decision slot while the request is expired.
- Approving an expired request answers 410.
- A request that waits for approval is in the end carried out, closed or expired.
- A request filed at step 1 is expired at step 3.
- The requester is told by email when the request expires.
