# Jobs

A queue of jobs that clients submit and workers run. A job may be taken twice at most.

## J: Running jobs

- A client submits a job, and it waits.
- A worker takes a waiting job that has tries left, and it is running with one more try used.
- A running job succeeds, and it is done.
- A running job that fails with tries left waits again.
- A running job that fails with no tries left is failed.
- A job is in exactly one state at a time.
- A job is never taken more than 2 times.
- Submitting a job answers 202, and reading a job answers 200.
- The job page shows a Refresh button in the toolbar and a badge in the header: Waiting, Running, Done or Failed.
