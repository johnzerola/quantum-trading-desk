// Pure rate-limit/backoff gate. Reddit's free keyless feeds allow ~1 request per minute window per IP.
export interface Gate { nextAllowed: number; failures: number }

export const MIN_INTERVAL_MS = 90_000; // never call more often than this, even on success
export const MAX_BACKOFF_MS = 15 * 60_000;

export const canCall = (g: Gate, now: number) => now >= g.nextAllowed;

/** After a call: success waits the minimum interval; failure doubles the wait, honouring the server's reset hint. */
export function afterCall(g: Gate, now: number, ok: boolean, resetHintSec?: number): Gate {
  if (ok) return { failures: 0, nextAllowed: now + MIN_INTERVAL_MS };
  const failures = g.failures + 1;
  const exp = Math.min(MAX_BACKOFF_MS, MIN_INTERVAL_MS * 2 ** (failures - 1));
  const hint = resetHintSec && resetHintSec > 0 ? resetHintSec * 1000 : 0;
  return { failures, nextAllowed: now + Math.max(exp, hint) };
}
