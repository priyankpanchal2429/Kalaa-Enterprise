import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';

export type DashboardPanelKind = 'orders' | 'order' | 'payments' | 'customers' | 'products';

/**
 * URL-synced state for Dashboard slide-in subpages (`?panel=...`).
 * Preserves deep-links, browser Back/Forward navigation, and in-panel sub-navigation.
 */
export function useDashboardPanel() {
  const [searchParams, setSearchParams] = useSearchParams();

  const panel = (searchParams.get('panel') as DashboardPanelKind | null) ?? null;
  const orderId = searchParams.get('orderId') ?? undefined;
  const from = (searchParams.get('from') as DashboardPanelKind | null) ?? null;
  const filter = searchParams.get('filter') ?? undefined;

  const openPanel = useCallback(
    (
      nextPanel: DashboardPanelKind,
      opts?: { orderId?: string; from?: DashboardPanelKind; filter?: string },
    ) => {
      const next = new URLSearchParams(searchParams);
      next.set('panel', nextPanel);
      if (opts?.orderId) next.set('orderId', opts.orderId);
      else next.delete('orderId');
      if (opts?.from) next.set('from', opts.from);
      else next.delete('from');
      if (opts?.filter) next.set('filter', opts.filter);
      else next.delete('filter');
      setSearchParams(next);
    },
    [searchParams, setSearchParams],
  );

  const closePanel = useCallback(() => {
    const next = new URLSearchParams(searchParams);
    next.delete('panel');
    next.delete('orderId');
    next.delete('from');
    next.delete('filter');
    setSearchParams(next, { replace: false });
  }, [searchParams, setSearchParams]);

  return {
    panel,
    orderId,
    from,
    filter,
    openPanel,
    closePanel,
  };
}
