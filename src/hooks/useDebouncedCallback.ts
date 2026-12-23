import { useCallback, useEffect, useMemo, useRef } from "react";

export interface Debounced<A extends unknown[]> {
  /** Call `fn` with these arguments once calls stop for `delayMs`; each call restarts the wait. */
  (...args: A): void;
  /** Run a waiting call now (no-op when nothing is waiting). */
  flush: () => void;
  /** Drop a waiting call. */
  cancel: () => void;
}

/**
 * `fn`, called only after calls stop for `delayMs`. Debouncing the callback (rather than a value) lets it
 * update several pieces of state together, in one render: a search and its page reset cause one request, not two.
 * Always calls the latest `fn`; a waiting call is dropped on unmount.
 */
export function useDebouncedCallback<A extends unknown[]>(fn: (...args: A) => void, delayMs: number): Debounced<A> {
  const fnRef = useRef(fn);
  useEffect(() => {
    fnRef.current = fn;
  });

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef<A | null>(null);

  const cancel = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    pending.current = null;
  }, []);

  const flush = useCallback(() => {
    const args = pending.current;
    cancel();
    if (args) fnRef.current(...args);
  }, [cancel]);

  useEffect(() => cancel, [cancel]);

  return useMemo(() => {
    const debounced = ((...args: A) => {
      if (timer.current) clearTimeout(timer.current);
      pending.current = args;
      timer.current = setTimeout(flush, delayMs);
    }) as Debounced<A>;
    debounced.flush = flush;
    debounced.cancel = cancel;
    return debounced;
  }, [delayMs, flush, cancel]);
}
