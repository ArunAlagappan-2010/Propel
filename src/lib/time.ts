import "server-only";

/**
 * The current time for Server Components. They render once per request, so
 * reading the clock here is deterministic for that render, which is what the
 * React purity lint rule is guarding against on the client.
 */
export function requestNow(): number {
  return Date.now();
}
