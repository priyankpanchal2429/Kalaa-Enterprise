import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Role } from '@kalaa/shared';
import { apiRequest, getAccessToken, getApiUrl, setAccessToken, setOnSessionExpired } from '../lib/api';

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
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('ke-theme');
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

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('ke-theme', theme);
  }, [theme]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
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
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 3800);
  }, []);

  const setSession = useCallback((token: string, nextUser: AuthUser) => {
    setAccessToken(token);
    setUser(nextUser);
  }, []);

  const logout = useCallback(async () => {
    await apiRequest('/api/v1/auth/logout', { method: 'POST' }).catch(() => undefined);
    setAccessToken(null);
    setUser(null);
    setCart([]);
  }, []);

  const logoutAll = useCallback(async () => {
    await apiRequest('/api/v1/auth/logout-all', { method: 'POST' }).catch(() => undefined);
    setAccessToken(null);
    setUser(null);
    setCart([]);
    toast('Signed out from all devices', 'info');
  }, [toast]);

  // Auto-redirect when refresh token expires or is revoked
  useEffect(() => {
    setOnSessionExpired(() => {
      setUser(null);
      setCart([]);
      toast('Session expired. Please sign in again.', 'info');
    });
    return () => setOnSessionExpired(null);
  }, [toast]);

  // Proactive silent refresh before 15m access token expiry + on PWA resume
  useEffect(() => {
    if (!user) return;
    const doSilentRefresh = async () => {
      try {
        const res = await fetch(getApiUrl('/api/v1/auth/refresh'), {
          method: 'POST',
          credentials: 'include',
        });
        if (res.ok) {
          const json = await res.json();
          if (json?.data?.accessToken) {
            setAccessToken(json.data.accessToken);
            if (json.data.user) setUser(json.data.user);
          }
        } else if (res.status === 401) {
          setAccessToken(null);
          setUser(null);
          setCart([]);
        }
      } catch {
        // Offline — retry on next interval/visibility change
      }
    };

    const interval = setInterval(doSilentRefresh, 14 * 60 * 1000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void doSilentRefresh();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [user]);

  const refreshUser = useCallback(async () => {
    const me = await apiRequest<AuthUser>('/api/v1/auth/me');
    setUser(me);
  }, []);

  // Restore session silently via HttpOnly refresh cookie
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const warmingTimer = setTimeout(() => {
      if (active) setServerWarming(true);
    }, 2500);
    const abortTimer = setTimeout(() => controller.abort(), 45000);

    (async () => {
      try {
        const res = await fetch(getApiUrl('/api/v1/auth/refresh'), {
          method: 'POST',
          credentials: 'include',
          signal: controller.signal,
        });
        if (res.ok && active) {
          const json = await res.json();
          if (json?.data?.accessToken && json?.data?.user) {
            setAccessToken(json.data.accessToken);
            setUser(json.data.user);
          }
        }
      } catch {
        // No session, timeout, or offline
      } finally {
        clearTimeout(warmingTimer);
        clearTimeout(abortTimer);
        if (active) {
          setServerWarming(false);
          setAuthLoading(false);
        }
      }
    })();
    return () => {
      active = false;
      clearTimeout(warmingTimer);
      clearTimeout(abortTimer);
      controller.abort();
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
      let data: unknown = null;
      try {
        data = JSON.parse(ev.data);
      } catch {
        data = ev.data;
      }
      setLastLiveEvent({ type, data });
      setLiveTick((t) => t + 1);
      if (type === 'order:new') {
        toast('New order received', 'info');
      } else if (type === 'customer:registered') {
        toast('New customer registration pending approval', 'info');
      } else if (type === 'ledger:updated') {
        toast('Account balance updated', 'success');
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

  const cartTotalPaise = cart.reduce((sum, i) => sum + Math.round(i.unitPricePaise * i.quantity), 0);

  return (
    <AppContext.Provider
      value={{
        theme,
        toggleTheme: () => setTheme((t) => (t === 'light' ? 'dark' : 'light')),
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
      }}
    >
      {!isOnline && (
        <div className="fixed top-0 inset-x-0 z-[100] bg-[var(--status-red)] px-4 py-2 text-center text-[13px] font-semibold text-white">
          You are offline — live balances and orders cannot update.
        </div>
      )}
      {children}
      <div className="fixed bottom-20 sm:bottom-6 left-1/2 z-[90] flex -translate-x-1/2 flex-col gap-2 w-[90%] max-w-sm pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto rounded-[14px] px-4 py-3 text-[14px] font-medium shadow-lg text-center ${
              t.type === 'error'
                ? 'bg-[var(--status-red)] text-white'
                : t.type === 'success'
                  ? 'bg-[var(--status-green)] text-white'
                  : 'bg-[var(--label)] text-[var(--bg-grouped)]'
            }`}
          >
            {t.message}
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
