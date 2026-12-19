// Optional task: fill in the function bodies. The task is in README.md.
// Do not rename the functions.

export async function withTimeout<T>(operation: Promise<T>, timeoutMs: number): Promise<T> {
  throw new Error('Not implemented');
}

export async function waitFor(
  check: () => Promise<boolean>,
  timeoutMs: number,
  intervalMs: number,
): Promise<void> {
  throw new Error('Not implemented');
}
