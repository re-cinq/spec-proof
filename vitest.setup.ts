import { afterEach } from "vitest";

// Most tests wait for Maude without yielding, and a worker that does not yield for a minute fails the run although every test passed.
afterEach(() => new Promise<void>((resolve) => void setImmediate(resolve)));
