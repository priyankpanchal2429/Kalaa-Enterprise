import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchWithCache, getCachedData, setCachedData } from '@/lib/cache';

interface UseCachedQueryOptions<T = unknown> {
  refreshToken?: number;
  debounceMs?: number;
  onSuccess?: (data: T) => void;
  onError?: (err: Error) => void;
}

/**
 * Stale-while-revalidate hook backed by the in-memory session cache.
 * Renders cached data synchronously (0ms) on route revisits and silently updates in background.
 */
export function useCachedQuery<T>(
  key: string | null,
  fetcher: () => Promise<T>,
  options: UseCachedQueryOptions<T> = {},
): {
  data: T | undefined;
  loading: boolean;
  error: Error | null;
  refetch: () => Promise<void>;
  setData: (next: T | ((prev: T | undefined) => T)) => void;
} {
  const { refreshToken = 0, debounceMs = 0, onSuccess, onError } = options;
  const fetcherRef = useRef(fetcher);
  const onSuccessRef = useRef(onSuccess);
  const onErrorRef = useRef(onError);
  fetcherRef.current = fetcher;
  onSuccessRef.current = onSuccess;
  onErrorRef.current = onError;

  const [state, setState] = useState<{
    key: string | null;
    data: T | undefined;
    loading: boolean;
    error: Error | null;
  }>(() => {
    const cached = key ? getCachedData<T>(key) : undefined;
    return {
      key,
      data: cached,
      loading: Boolean(key) && cached === undefined,
      error: null,
    };
  });

  // Synchronously resolve cache whenever key changes so route transitions never flash skeletons
  const effectiveCached = key ? getCachedData<T>(key) : undefined;
  const data = state.key === key ? state.data : effectiveCached;
  const loading =
    state.key === key ? state.loading : Boolean(key) && effectiveCached === undefined;
  const error = state.key === key ? state.error : null;

  const refetch = useCallback(async () => {
    if (!key) return;
    const hasCached = getCachedData<T>(key) !== undefined;
    if (!hasCached) {
      setState((prev) => ({
        key,
        data: prev.key === key ? prev.data : undefined,
        loading: true,
        error: null,
      }));
    }
    try {
      const next = await fetchWithCache(key, () => fetcherRef.current(), { force: true });
      setState({ key, data: next, loading: false, error: null });
      onSuccessRef.current?.(next);
    } catch (err) {
      const errorObj = err as Error;
      setState((prev) => ({
        key,
        data: prev.key === key ? prev.data : getCachedData<T>(key),
        loading: false,
        error: errorObj,
      }));
      onErrorRef.current?.(errorObj);
    }
  }, [key]);

  useEffect(() => {
    if (!key) {
      setState({ key: null, data: undefined, loading: false, error: null });
      return;
    }

    let cancelled = false;
    const cached = getCachedData<T>(key);
    setState({ key, data: cached, loading: cached === undefined, error: null });

    const execute = async () => {
      try {
        const next = await fetchWithCache(key, () => fetcherRef.current(), { force: true });
        if (!cancelled) {
          setState({ key, data: next, loading: false, error: null });
          onSuccessRef.current?.(next);
        }
      } catch (err) {
        if (!cancelled) {
          const errorObj = err as Error;
          setState({ key, data: cached, loading: false, error: errorObj });
          onErrorRef.current?.(errorObj);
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
        return { key, data: resolved, loading: false, error: null };
      });
    },
    [key],
  );

  return { data, loading, error, refetch, setData };
}
