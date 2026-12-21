import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchWithCache, getCachedData, setCachedData } from '@/lib/cache';

interface UseCachedQueryOptions {
  refreshToken?: number;
  debounceMs?: number;
  onError?: (err: Error) => void;
}

/**
 * Stale-while-revalidate hook backed by the in-memory session cache.
 * Renders cached data synchronously (0ms) on route revisits and silently updates in background.
 */
export function useCachedQuery<T>(
  key: string | null,
  fetcher: () => Promise<T>,
  options: UseCachedQueryOptions = {},
): {
  data: T | undefined;
  loading: boolean;
  refetch: () => Promise<void>;
  setData: (next: T | ((prev: T | undefined) => T)) => void;
} {
  const { refreshToken = 0, debounceMs = 0, onError } = options;
  const fetcherRef = useRef(fetcher);
  const onErrorRef = useRef(onError);
  fetcherRef.current = fetcher;
  onErrorRef.current = onError;

  const [state, setState] = useState<{ key: string | null; data: T | undefined; loading: boolean }>(
    () => {
      const cached = key ? getCachedData<T>(key) : undefined;
      return {
        key,
        data: cached,
        loading: Boolean(key) && cached === undefined,
      };
    },
  );

  // Synchronously resolve cache whenever key changes so route transitions never flash skeletons
  const effectiveCached = key ? getCachedData<T>(key) : undefined;
  const data = state.key === key ? state.data : effectiveCached;
  const loading =
    state.key === key ? state.loading : Boolean(key) && effectiveCached === undefined;

  const refetch = useCallback(async () => {
    if (!key) return;
    const hasCached = getCachedData<T>(key) !== undefined;
    if (!hasCached) {
      setState((prev) => ({ key, data: prev.key === key ? prev.data : undefined, loading: true }));
    }
    try {
      const next = await fetchWithCache(key, () => fetcherRef.current(), { force: true });
      setState({ key, data: next, loading: false });
    } catch (err) {
      setState((prev) => ({
        key,
        data: prev.key === key ? prev.data : getCachedData<T>(key),
        loading: false,
      }));
      onErrorRef.current?.(err as Error);
    }
  }, [key]);

  useEffect(() => {
    if (!key) {
      setState({ key: null, data: undefined, loading: false });
      return;
    }

    let cancelled = false;
    const cached = getCachedData<T>(key);
    setState({ key, data: cached, loading: cached === undefined });

    const execute = async () => {
      try {
        const next = await fetchWithCache(key, () => fetcherRef.current(), { force: true });
        if (!cancelled) {
          setState({ key, data: next, loading: false });
        }
      } catch (err) {
        if (!cancelled) {
          setState({ key, data: cached, loading: false });
          onErrorRef.current?.(err as Error);
        }
      }
    };

    if (debounceMs > 0 && cached === undefined) {
      const timer = setTimeout(() => {
        void execute();
      }, debounceMs);
      return () => {
        cancelled = true;
        clearTimeout(timer);
      };
    }

    void execute();
    return () => {
      cancelled = true;
    };
  }, [key, refreshToken, debounceMs]);

  const setData = useCallback(
    (next: T | ((prev: T | undefined) => T)) => {
      if (!key) return;
      setState((prev) => {
        const base = prev.key === key ? prev.data : getCachedData<T>(key);
        const resolved =
          typeof next === 'function' ? (next as (p: T | undefined) => T)(base) : next;
        setCachedData(key, resolved);
        return { key, data: resolved, loading: false };
      });
    },
    [key],
  );

  return { data, loading, refetch, setData };
}
