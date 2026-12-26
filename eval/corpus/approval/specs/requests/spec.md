# Requests

A person files a request and an approver decides it.

## R: Filing and deciding

- A person files a request, which then waits for approval.
- An approver approves or rejects a request that waits for approval.
- An approved request is carried out and a rejected request is closed.
- A request is never carried out without an approval.
- Nobody approves their own request.
- The request page shows an Approve button in the decision slot while the request waits.
- The request page shows the state of the request in the status slot: Waiting, Approved, Rejected, Done or Closed.
- Approving a request answers 200 while it waits and 409 once it is decided.
