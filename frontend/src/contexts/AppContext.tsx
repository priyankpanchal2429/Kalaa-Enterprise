import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  RiCheckLine,
  RiCloseLine,
  RiErrorWarningLine,
  RiInformationLine,
} from '@remixicon/react';
import type { Role } from '@kalaa/shared';
import {
  apiRequest,
  getAccessToken,
  getApiUrl,
  performSilentRefresh,
  setAccessToken,
  setOnSessionExpired,
} from '../lib/api';
import { showLocalAppNotification } from '../lib/push';
import { clearCache } from '../lib/cache';

export interface AuthUser {
  id: string;
  role: Role;
  name: string;
  username?: string;
  mobile?: string;
  companyName?: string;
  customerCode?: string;
  address?: string;
  gstNumber?: string;
  twoFactorEnabled?: boolean;
}

export interface CartItem {
  key: string; // productId:variantId
  productId: string;
  variantId?: string;
  name: string;
  variantLabel?: string;
  unit: string;
  unitPricePaise: number;
  minOrderQty: number;
  quantity: number;
  imageUrl?: string;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface ToastItem {
  id: number;
  type: 'success' | 'error' | 'info';
  message: string;
}

interface AppContextValue {
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  user: AuthUser | null;
  authLoading: boolean;
  serverWarming: boolean;
  setSession: (token: string, user: AuthUser) => void;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  refreshUser: () => Promise<void>;
  cart: CartItem[];
  addToCart: (item: CartItem) => void;
  updateCartQty: (key: string, qty: number) => void;
  removeFromCart: (key: string) => void;
  clearCart: () => void;
  cartTotalPaise: number;
  toast: (message: string, type?: 'success' | 'error' | 'info') => void;
  isOnline: boolean;
  liveTick: number;
  lastLiveEvent: { type: string; data: unknown } | null;
  refreshing: boolean;
  triggerRefresh: (opts?: { reloadPage?: boolean }) => Promise<void>;
  canInstallApp: boolean;
  isStandaloneApp: boolean;
  promptInstallApp: () => Promise<'accepted' | 'dismissed' | 'unavailable'>;
}

const AppContext = createContext<AppContextValue | null>(null);

/**
 * Checks if a newer Vite bundle is deployed on Vercel and updates any registered Service Worker.
 * Returns true if the page initiated a reload onto the new build.
 */
async function checkForNewBuildAndUpdateSw(): Promise<boolean> {
  if (typeof window === 'undefined' || !navigator.onLine) return false;

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker
      .getRegistration()
      .then((reg) => reg?.update())
      .catch(() => undefined);
  }

  try {
    const currentScript = document
      .querySelector('script[type="module"][src*="/assets/"]')
      ?.getAttribute('src');
    if (!currentScript) return false;

    const htmlPath = window.location.pathname.startsWith('/admin')
      ? '/admin/index.html'
      : window.location.pathname.startsWith('/customer')
        ? '/customer/index.html'
        : '/index.html';

    const resp = await fetch(`${htmlPath}?_=${Date.now()}`, { cache: 'no-store' });
    if (!resp.ok) return false;

    const html = await resp.text();
    // Guard against unexpected fallback pages before reloading to prevent reload loops
    if (html.includes('type="module"') && html.includes('/assets/') && !html.includes(currentScript)) {
      if ('caches' in window) {
        await caches
          .keys()
          .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
          .catch(() => undefined);
      }
      window.location.reload();
      return true;
    }
  } catch {
    // Transient network error — continue with in-place data sync
  }

  return false;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('boardui:theme') || localStorage.getItem('ke-theme');
    return saved === 'dark' ? 'dark' : 'light';
  });
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [serverWarming, setServerWarming] = useState(false);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [liveTick, setLiveTick] = useState(0);
  const [lastLiveEvent, setLastLiveEvent] = useState<{ type: string; data: unknown } | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandaloneApp, setIsStandaloneApp] = useState(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true
    );
  });
  const lastRefreshAtRef = useRef<number>(Date.now());
  const lastAutoSyncAtRef = useRef<number>(Date.now());

  useEffect(() => {
    void checkForNewBuildAndUpdateSw();
  }, []);

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstallPrompt(null);
      setIsStandaloneApp(true);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const promptInstallApp = useCallback(async () => {
    if (!installPrompt) return 'unavailable' as const;
    await installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    if (outcome === 'accepted') setInstallPrompt(null);
    return outcome;
  }, [installPrompt]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('ke-theme', theme);
    localStorage.setItem('boardui:theme', theme);
    const themeMeta = document.getElementById('app-theme-color');
    if (themeMeta) {
      themeMeta.setAttribute('content', theme === 'dark' ? '#0e1014' : '#f6f7f9');
    }
  }, [theme]);

  useEffect(() => {
    const onThemeEvent = () => {
      const next = document.documentElement.classList.contains('dark') ? 'dark' : 'light';
      setTheme((prev) => (prev === next ? prev : next));
    };
    window.addEventListener('boardui:theme-change', onThemeEvent);
    return () => window.removeEventListener('boardui:theme-change', onThemeEvent);
  }, []);

  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      if (Date.now() - lastAutoSyncAtRef.current < 3000) return;
      lastAutoSyncAtRef.current = Date.now();
      void checkForNewBuildAndUpdateSw().then((reloading) => {
        if (!reloading) setLiveTick((t) => t + 1);
      });
    };
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const toast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-2), { id, type, message }]);
    // Confirmations auto-dismiss after 3.4s; errors stay visible until dismissed per UX guidelines
    if (type !== 'error') {
      setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 3400);
    }
  }, []);

  const setSession = useCallback((token: string, nextUser: AuthUser) => {
    clearCache();
    lastRefreshAtRef.current = Date.now();
    setAccessToken(token);
    setUser(nextUser);
  }, []);

  const logout = useCallback(async () => {
    await apiRequest('/api/v1/auth/logout', { method: 'POST' }).catch(() => undefined);
    setAccessToken(null);
    clearCache();
    setUser(null);
    setCart([]);
  }, []);

  const logoutAll = useCallback(async () => {
    await apiRequest('/api/v1/auth/logout-all', { method: 'POST' }).catch(() => undefined);
    setAccessToken(null);
    clearCache();
    setUser(null);
    setCart([]);
    toast('Signed out from all devices', 'info');
  }, [toast]);

  // Auto-redirect when refresh token expires or is revoked
  useEffect(() => {
    setOnSessionExpired(() => {
      clearCache();
      setUser(null);
      setCart([]);
      toast('Session expired. Please sign in again.', 'info');
    });
    return () => setOnSessionExpired(null);
  }, [toast]);

  const refreshUser = useCallback(async () => {
    const me = await apiRequest<AuthUser>('/api/v1/auth/me');
    setUser(me);
  }, []);

  // Proactive silent refresh + automatic in-place data sync when opening/resuming Admin or Customer PWA
  useEffect(() => {
    if (!user) return;
    const runTokenRefresh = async (force = false) => {
      if (!force && Date.now() - lastRefreshAtRef.current < 10 * 60 * 1000) return;
      const result = await performSilentRefresh();
      if (!result) return; // Offline / transient error — keep session state
      if (result.accessToken && result.user) {
        lastRefreshAtRef.current = Date.now();
        setUser(result.user as AuthUser);
      } else if (result.status === 401) {
        setAccessToken(null);
        setUser(null);
        setCart([]);
      }
    };

    const syncOnAppOpen = async () => {
      if (!navigator.onLine) return;
      if (Date.now() - lastAutoSyncAtRef.current < 3000) return;
      lastAutoSyncAtRef.current = Date.now();

      const reloading = await checkForNewBuildAndUpdateSw();
      if (reloading) return;

      await runTokenRefresh(false);
      setLiveTick((t) => t + 1);
      void refreshUser().catch(() => undefined);
    };

    const interval = setInterval(() => void runTokenRefresh(true), 14 * 60 * 1000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void syncOnAppOpen();
      }
    };
    const onResume = () => {
      void syncOnAppOpen();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pageshow', onResume);
    window.addEventListener('focus', onResume);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pageshow', onResume);
      window.removeEventListener('focus', onResume);
    };
  }, [user, refreshUser]);

  // Restore session silently via single-flight HttpOnly refresh cookie (retried once on cold-start 5xx/offline)
  useEffect(() => {
    let active = true;
    const warmingTimer = setTimeout(() => {
      if (active) setServerWarming(true);
    }, 2000);

    (async () => {
      try {
        let result = await performSilentRefresh();
        if (active && (!result || (result.status >= 500 && !result.accessToken))) {
          await new Promise((r) => setTimeout(r, 2000));
          if (active) result = await performSilentRefresh();
        }
        if (result?.accessToken && result.user && active) {
          setUser(result.user as AuthUser);
        }
      } finally {
        clearTimeout(warmingTimer);
        if (active) {
          setServerWarming(false);
          setAuthLoading(false);
        }
      }
    })();
    return () => {
      active = false;
      clearTimeout(warmingTimer);
    };
  }, []);

  // Live SSE subscription when authenticated
  useEffect(() => {
    if (!user) return;
    const token = getAccessToken();
    if (!token) return;

    const es = new EventSource(
      getApiUrl(`/api/v1/notifications/stream?accessToken=${encodeURIComponent(token)}`),
      { withCredentials: true },
    );

    const handleEvent = (type: string) => (ev: MessageEvent) => {
      let data: Record<string, unknown> | null = null;
      try {
        data = JSON.parse(ev.data) as Record<string, unknown>;
      } catch {
        data = null;
      }
      setLastLiveEvent({ type, data });
      setLiveTick((t) => t + 1);

      const defaultPortalUrl = user.role === 'SUPER_ADMIN' ? '/admin' : '/customer';
      const payloadData = (data?.data as Record<string, unknown> | undefined) ?? data ?? undefined;
      const targetUrl =
        typeof payloadData?.url === 'string' && payloadData.url.startsWith('/')
          ? payloadData.url
          : defaultPortalUrl;
      const notifTag =
        typeof data?.notificationId === 'string'
          ? data.notificationId
          : typeof payloadData?.notificationId === 'string'
            ? payloadData.notificationId
            : `kalaa-sse-${type}`;

      if (type === 'order:new') {
        toast('New order received', 'info');
        void showLocalAppNotification({
          title: 'New Order Received',
          body: 'A customer placed a new wholesale order.',
          url: '/admin/orders',
          tag: notifTag,
        });
      } else if (type === 'customer:registered') {
        toast('New customer registration pending approval', 'info');
        void showLocalAppNotification({
          title: 'New Customer Registration',
          body: 'A new customer is waiting for approval.',
          url: '/admin/customers',
          tag: notifTag,
        });
      } else if (type === 'ledger:updated') {
        toast('Account balance updated', 'success');
        void showLocalAppNotification({
          title: 'Account Balance Updated',
          body: 'Your payment or invoice ledger has been updated.',
          url: '/customer/payments',
          tag: notifTag,
        });
      } else if (type === 'notification' && typeof data?.title === 'string') {
        void showLocalAppNotification({
          title: data.title,
          body: typeof data.body === 'string' ? data.body : 'Tap to open Kalaa Enterprise.',
          url: targetUrl,
          tag: notifTag,
        });
      }
    };

    es.addEventListener('order:new', handleEvent('order:new'));
    es.addEventListener('order:updated', handleEvent('order:updated'));
    es.addEventListener('customer:registered', handleEvent('customer:registered'));
    es.addEventListener('ledger:updated', handleEvent('ledger:updated'));
    es.addEventListener('notification', handleEvent('notification'));

    return () => es.close();
  }, [user, toast]);

  const addToCart = useCallback(
    (item: CartItem) => {
      setCart((prev) => {
        const existing = prev.find((c) => c.key === item.key);
        if (existing) {
          return prev.map((c) =>
            c.key === item.key ? { ...c, quantity: c.quantity + item.quantity } : c,
          );
        }
        return [...prev, item];
      });
      toast(`Added ${item.name} to cart`, 'success');
    },
    [toast],
  );

  const updateCartQty = useCallback((key: string, qty: number) => {
    setCart((prev) =>
      qty <= 0 ? prev.filter((c) => c.key !== key) : prev.map((c) => (c.key === key ? { ...c, quantity: qty } : c)),
    );
  }, []);

  const removeFromCart = useCallback((key: string) => {
    setCart((prev) => prev.filter((c) => c.key !== key));
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const triggerRefresh = useCallback(
    async (opts?: { reloadPage?: boolean }) => {
      if (refreshing) return;
      setRefreshing(true);

      if (opts?.reloadPage && navigator.onLine) {
        if ('caches' in window) {
          await caches
            .keys()
            .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
            .catch(() => undefined);
        }
        // Let the smooth refresh pill animation appear cleanly before reloading
        await new Promise((resolve) => setTimeout(resolve, 260));
        window.location.reload();
        return;
      }

      const reloading = await checkForNewBuildAndUpdateSw();
      if (reloading) return;

      lastAutoSyncAtRef.current = Date.now();
      setLiveTick((t) => t + 1);
      void refreshUser().catch(() => undefined);
      await new Promise((resolve) => setTimeout(resolve, 550));
      setRefreshing(false);
    },
    [refreshing, refreshUser],
  );

  const cartTotalPaise = cart.reduce((sum, i) => sum + Math.round(i.unitPricePaise * i.quantity), 0);

  return (
    <AppContext.Provider
      value={{
        theme,
        toggleTheme: () =>
          setTheme((t) => {
            const next = t === 'light' ? 'dark' : 'light';
            window.dispatchEvent(new CustomEvent('boardui:theme-change'));
            return next;
          }),
        user,
        authLoading,
        serverWarming,
        setSession,
        logout,
        logoutAll,
        refreshUser,
        cart,
        addToCart,
        updateCartQty,
        removeFromCart,
        clearCart,
        cartTotalPaise,
        toast,
        isOnline,
        liveTick,
        lastLiveEvent,
        refreshing,
        triggerRefresh,
        canInstallApp: Boolean(installPrompt) && !isStandaloneApp,
        isStandaloneApp,
        promptInstallApp,
      }}
    >
      {!isOnline && (
        <div
          role="status"
          className="pointer-events-none fixed left-1/2 top-[calc(env(safe-area-inset-top)+56px)] z-[90] w-[calc(100vw-32px)] max-w-sm -translate-x-1/2 rounded-full bg-status-rose-text px-4 py-1.5 text-center text-caption-1-semibold text-white shadow-md lg:top-4"
        >
          Offline — live orders and balances paused.
        </div>
      )}
      {children}
      <div className="pointer-events-none fixed left-1/2 top-[calc(env(safe-area-inset-top)+12px)] z-[95] flex w-[calc(100vw-24px)] max-w-sm -translate-x-1/2 flex-col items-center gap-2 lg:top-5">
        {toasts.map((t) => {
          const isError = t.type === 'error';
          const Icon = isError
            ? RiErrorWarningLine
            : t.type === 'success'
              ? RiCheckLine
              : RiInformationLine;
          return (
            <div
              key={t.id}
              role={isError ? 'alert' : 'status'}
              aria-live={isError ? 'assertive' : 'polite'}
              onClick={() => setToasts((prev) => prev.filter((item) => item.id !== t.id))}
              className={`animate-page pointer-events-auto inline-flex min-h-[40px] max-w-full items-center gap-2.5 px-4 py-2 text-[13.5px] font-medium shadow-xl cursor-pointer ${
                isError
                  ? 'w-full justify-between rounded-2xl border border-[#fca5a5]/60 bg-[var(--fintech-surface)] text-[#dc2626] dark:border-[#f87171]/40 dark:text-[#f87171]'
                  : 'w-fit rounded-full border border-white/15 fintech-black-card text-white'
              }`}
            >
              <span className="flex min-w-0 items-center gap-2">
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="leading-snug">{t.message}</span>
              </span>
              {isError && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setToasts((prev) => prev.filter((item) => item.id !== t.id));
                  }}
                  aria-label="Dismiss alert"
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full opacity-75 hover:opacity-100 cursor-pointer"
                >
                  <RiCloseLine className="h-4 w-4" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
