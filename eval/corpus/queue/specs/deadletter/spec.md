# Dead letter

Jobs that use up their tries are kept for an operator. Builds on [jobs](../jobs/spec.md).

## D: The dead-letter list

- A running job that fails with no tries left moves to the dead-letter list, instead of being failed.
- An operator can requeue a dead job once, and it waits again with no tries used.
- An operator can discard a dead job.
- A job on the dead-letter list has used all its tries.
- Requeueing a dead job answers 202.
- Reading a job on the dead-letter list answers 200.
- The job page shows a Dead badge in the header for a dead job.
- Every submitted job ends done, dead or discarded in the end.
- Example: a job that fails on its second try is dead with two tries used.
- The operator is told by email when a job becomes dead.
