import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { isAbort, type Pagination } from "@/lib/api";

/* ------------------------------------------------------------------------------------------ */
/* Data loading                                                                                */
/* ------------------------------------------------------------------------------------------ */

export interface QueryState<T> {
  data: T | null;
  error: string | null;
  loading: boolean;
  /** Re-run the request (e.g. after a mutation). */
  reload: () => void;
}

/**
 * Runs `load` whenever `deps` change, cancelling the previous request so a slow response for an
 * old filter can never overwrite a newer one. Keeps the previous data while reloading.
 */
export function useApiQuery<T>(
  load: (signal: AbortSignal) => Promise<T>,
  deps: unknown[],
): QueryState<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);
  const loadRef = useRef(load);
  loadRef.current = load;

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    loadRef
      .current(controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setData(result);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted || isAbort(err)) return;
        setError(err instanceof Error ? err.message : "Something went wrong.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- deps are supplied by the caller
  }, [...deps, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { data, error, loading, reload };
}

/** Wraps an async action with busy + error state, for buttons and form submits. */
export function useAction<A extends unknown[], R>(fn: (...args: A) => Promise<R>) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = useCallback(
    async (...args: A): Promise<R | undefined> => {
      setBusy(true);
      setError(null);
      try {
        return await fn(...args);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Something went wrong.");
        return undefined;
      } finally {
        setBusy(false);
      }
    },
    [fn],
  );
  return { run, busy, error, setError };
}

/** Debounces a fast-changing value (e.g. a search box) before it triggers a request. */
export function useDebounced<T>(value: T, ms = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return debounced;
}

export function pagerProps(p: Pagination | undefined | null) {
  return { page: p?.page ?? 1, pages: p?.pages ?? 1, total: p?.total ?? 0 };
}

export const controlStyle: CSSProperties = {
  width: "100%",
  padding: "0.5rem 0.625rem",
  border: "1px solid hsl(var(--border))",
  borderRadius: "0.5rem",
  fontSize: "0.875rem",
  backgroundColor: "hsl(var(--background))",
  color: "hsl(var(--foreground))",
  boxSizing: "border-box",
  fontFamily: "inherit",
};
