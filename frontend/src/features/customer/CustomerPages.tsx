import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Package,
  Search,
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  Download,
  ClipboardList,
  LogOut,
  Moon,
  Sun,
  ChevronRight,
  Eye,
  EyeOff,
  SlidersHorizontal,
  Wallet,
} from 'lucide-react';
import {
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  type OrderStatus,
  type PaymentStatus,
} from '@kalaa/shared';
import { apiRequest, downloadAuthorizedFile } from '../../lib/api';
import { useApp } from '../../contexts/AppContext';
import {
  Badge,
  Button,
  Card,
  CopyCode,
  EmptyState,
  Input,
  Money,
  OrderStepper,
  PageLoader,
  Select,
  Sheet,
  Textarea,
  orderStatusTone,
} from '../../components/ui';
import { PushOptInCard } from '../../components/PushCard';
import { SessionsCard } from '../../components/SessionsCard';

/* ─── Types ───────────────────────────────────────────────────────────────── */

interface Category {
  _id: string;
  name: string;
}

interface Variant {
  _id: string;
  label: string;
  sku: string;
  size?: string;
  sellingPricePaise: number;
  wholesalePricePaise: number;
  stockQty: number;
  minOrderQty: number;
  isActive: boolean;
}

interface Product {
  _id: string;
  name: string;
  categoryId?: { _id: string; name: string } | string;
  description: string;
  brand: string;
  size: string;
  sku: string;
  sellingPricePaise: number;
  wholesalePricePaise: number;
  unit: string;
  stockQty: number;
  minOrderQty: number;
  isAvailable: boolean;
  images: Array<{ url: string; publicId: string }>;
  variants: Variant[];
}

interface OrderRow {
  _id: string;
  orderNumber: string;
  totalPaise: number;
  subtotalPaise: number;
  gstPaise: number;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  customerNotes: string;
  createdAt: string;
}

/* ─── 1. Customer Home ────────────────────────────────────────────────────── */

export function CustomerHomePage() {
  const { liveTick, toast } = useApp();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [hideBalance, setHideBalance] = useState(false);
  const [quickSearch, setQuickSearch] = useState('');
  const [data, setData] = useState<{
    outstandingPaise: number;
    totalPaidPaise: number;
    totalBilledPaise: number;
    totalOrders: number;
    pendingOrders: number;
    completedOrders: number;
    recentOrders: OrderRow[];
  } | null>(null);

  const load = useCallback(async () => {
    try {
      const resp = await apiRequest<typeof data>('/api/v1/finance/customer/summary');
      setData(resp);
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load, liveTick]);

  if (loading) return <PageLoader />;
  if (!data) return null;

  const activeOrder = data.recentOrders.find(
    (o) => o.status !== 'DELIVERED' && o.status !== 'CANCELLED',
  );

  return (
    <div className="space-y-3.5 lg:space-y-5">
      {/* Jet-Black Hero Balance Card */}
      <div className="rounded-[var(--radius-lg)] bg-[var(--hero-bg)] p-4 text-[var(--hero-fg)] shadow-[var(--shadow-card)] sm:rounded-[var(--radius-xl)] sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[12px] text-[var(--hero-fg-muted)] sm:text-[13px]">Outstanding balance</p>
            <div className="mt-1 flex items-center gap-2">
              <span className="text-[28px] font-semibold leading-none tracking-[-0.02em] tabular-nums sm:text-[32px]">
                {hideBalance ? '₹ ••••••' : <Money paise={Math.max(0, data.outstandingPaise)} />}
              </span>
              <button
                type="button"
                onClick={() => setHideBalance((v) => !v)}
                aria-label={hideBalance ? 'Show balance' : 'Hide balance'}
                className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--hero-fg-muted)] transition-opacity hover:opacity-100 cursor-pointer"
              >
                {hideBalance ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
              </button>
            </div>
            <p className="mt-1.5 text-[12px] text-[var(--hero-fg-muted)] tabular-nums">
              Paid: {hideBalance ? '••••' : <Money paise={data.totalPaidPaise} compact />} · Billed:{' '}
              {hideBalance ? '••••' : <Money paise={data.totalBilledPaise} compact />}
            </p>
          </div>
          <Button
            variant="hero"
            size="sm"
            onClick={() => navigate('/customer/payments')}
          >
            Ledger
          </Button>
        </div>

        <div className="mt-3.5 grid grid-cols-2 gap-2.5 sm:mt-5 sm:gap-3">
          <Button
            variant="hero"
            className="min-h-[40px] w-full whitespace-nowrap px-3 text-[13px] sm:min-h-[44px] sm:text-[14px]"
            onClick={() => navigate('/customer/products')}
          >
            <Package className="h-4 w-4 shrink-0" strokeWidth={1.8} />
            New order
          </Button>
          <Button
            variant="hero"
            className="min-h-[40px] w-full whitespace-nowrap px-3 text-[13px] sm:min-h-[44px] sm:text-[14px]"
            onClick={() => navigate('/customer/orders')}
          >
            <ClipboardList className="h-4 w-4 shrink-0" strokeWidth={1.8} />
            Track orders
          </Button>
        </div>
      </div>

      {/* Pill Search Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          navigate(
            quickSearch.trim()
              ? `/customer/products?q=${encodeURIComponent(quickSearch.trim())}`
              : '/customer/products',
          );
        }}
        className="flex items-center gap-2 rounded-full bg-[var(--bg-cell)] p-1.5 pl-4 shadow-[var(--shadow-card)]"
      >
        <Search className="h-4 w-4 shrink-0 text-[var(--label-muted)]" />
        <input
          value={quickSearch}
          onChange={(e) => setQuickSearch(e.target.value)}
          placeholder="Search products or SKU"
          className="h-9 flex-1 bg-transparent text-[14px] text-[var(--label)] placeholder:text-[var(--placeholder)] outline-none"
        />
        <button
          type="submit"
          aria-label="Browse and filter products"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--accent-fill)] text-[var(--accent-fg)] transition-opacity hover:opacity-90 cursor-pointer"
        >
          <SlidersHorizontal className="h-4 w-4" />
        </button>
      </form>

      {/* Active Order Tracking Card */}
      {activeOrder && (
        <div className="space-y-2.5">
          <h2 className="px-1 text-[16px] font-semibold">Current tracking</h2>
          <Card onClick={() => navigate('/customer/orders')} className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[12px] text-[var(--label-2)]">Order ID</p>
                <div className="mt-0.5">
                  <CopyCode code={activeOrder.orderNumber} />
                </div>
              </div>
              <Badge tone={orderStatusTone(activeOrder.status)}>
                {ORDER_STATUS_LABELS[activeOrder.status]}
              </Badge>
            </div>
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-[var(--label-2)]">
                {new Date(activeOrder.createdAt).toLocaleDateString('en-IN', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}
              </span>
              <span className="font-semibold text-[var(--label)]">
                <Money paise={activeOrder.totalPaise} />
              </span>
            </div>
            <OrderStepper status={activeOrder.status} />
          </Card>
        </div>
      )}

      {/* Order Counts */}
      <div className="grid grid-cols-3 gap-3">
        <Card className="p-4 text-center" onClick={() => navigate('/customer/orders')}>
          <p className="text-[22px] font-semibold tabular-nums">{data.totalOrders}</p>
          <p className="mt-0.5 text-[12px] text-[var(--label-2)]">Total orders</p>
        </Card>
        <Card className="p-4 text-center" onClick={() => navigate('/customer/orders')}>
          <p className="text-[24px] font-semibold tabular-nums text-[var(--status-blue)]">
            {data.pendingOrders}
          </p>
          <p className="mt-1 text-[12px] text-[var(--label-2)]">Pending</p>
        </Card>
        <Card className="p-4 text-center" onClick={() => navigate('/customer/orders')}>
          <p className="text-[24px] font-semibold tabular-nums text-[var(--status-green)]">
            {data.completedOrders}
          </p>
          <p className="mt-1 text-[12px] text-[var(--label-2)]">Completed</p>
        </Card>
      </div>

      <PushOptInCard />

      {/* Recent Orders */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-[17px] font-semibold">Recent Orders</h2>
          <button
            onClick={() => navigate('/customer/orders')}
            className="text-[14px] font-medium text-[var(--accent-text)] cursor-pointer"
          >
            See All
          </button>
        </div>
        {data.recentOrders.length === 0 ? (
          <EmptyState
            icon={<Package className="h-6 w-6" />}
            title="No orders yet"
            description="Browse the product catalogue to place your first wholesale order."
            action={<Button onClick={() => navigate('/customer/products')}>Browse Products</Button>}
          />
        ) : (
          data.recentOrders.map((order) => (
            <Card key={order._id} onClick={() => navigate('/customer/orders')}>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[15px] font-semibold doc-code">{order.orderNumber}</p>
                  <p className="text-[12px] text-[var(--label-2)]">
                    {new Date(order.createdAt).toLocaleDateString('en-IN')}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[15px] font-semibold">
                    <Money paise={order.totalPaise} />
                  </p>
                  <div className="mt-1">
                    <Badge tone={orderStatusTone(order.status)}>
                      {ORDER_STATUS_LABELS[order.status] ?? order.status}
                    </Badge>
                  </div>
                </div>
              </div>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}

/* ─── 2. Products & Cart ──────────────────────────────────────────────────── */

export function CustomerProductsPage() {
  const { cart, addToCart, updateCartQty, removeFromCart, clearCart, cartTotalPaise, toast } =
    useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [sort, setSort] = useState('name_asc');

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [qty, setQty] = useState(1);

  const [cartOpen, setCartOpen] = useState(searchParams.get('cart') === 'open');
  const [orderNotes, setOrderNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (searchParams.get('cart') === 'open') {
      setCartOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (categoryId) params.set('categoryId', categoryId);
      if (q.trim()) params.set('q', q.trim());
      if (sort) params.set('sort', sort);
      const [cats, prods] = await Promise.all([
        apiRequest<Category[]>('/api/v1/catalog/categories'),
        apiRequest<Product[]>(`/api/v1/catalog/products?${params.toString()}`),
      ]);
      setCategories(cats);
      setProducts(prods);
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  }, [categoryId, q, sort, toast]);

  useEffect(() => {
    const t = setTimeout(loadCatalog, 180);
    return () => clearTimeout(t);
  }, [loadCatalog]);

  const openProduct = (p: Product) => {
    setSelectedProduct(p);
    const activeVars = p.variants.filter((v) => v.isActive);
    const firstVar = activeVars[0];
    setSelectedVariantId(firstVar?._id ?? '');
    setQty(firstVar?.minOrderQty ?? p.minOrderQty ?? 1);
  };

  const handleAddSelected = () => {
    if (!selectedProduct) return;
    const variant = selectedProduct.variants.find((v) => v._id === selectedVariantId);
    const price = variant
      ? variant.wholesalePricePaise || variant.sellingPricePaise
      : selectedProduct.wholesalePricePaise || selectedProduct.sellingPricePaise;
    const moq = variant ? variant.minOrderQty : selectedProduct.minOrderQty;
    if (qty < moq) {
      toast(`Minimum order quantity is ${moq} ${selectedProduct.unit}`, 'error');
      return;
    }
    addToCart({
      key: `${selectedProduct._id}:${variant?._id ?? 'base'}`,
      productId: selectedProduct._id,
      variantId: variant?._id,
      name: selectedProduct.name,
      variantLabel: variant?.label,
      unit: selectedProduct.unit,
      unitPricePaise: price,
      minOrderQty: moq,
      quantity: qty,
      imageUrl: selectedProduct.images[0]?.url,
    });
    setSelectedProduct(null);
  };

  const handlePlaceOrder = async () => {
    if (cart.length === 0) return;
    setSubmitting(true);
    try {
      const idempotencyKey = crypto.randomUUID();
      await apiRequest('/api/v1/orders', {
        method: 'POST',
        idempotencyKey,
        body: JSON.stringify({
          items: cart.map((c) => ({
            productId: c.productId,
            ...(c.variantId ? { variantId: c.variantId } : {}),
            quantity: c.quantity,
          })),
          customerNotes: orderNotes,
        }),
      });
      clearCart();
      setOrderNotes('');
      setCartOpen(false);
      toast('Order placed', 'success');
      navigate('/customer/orders');
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--label-2)]" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search products or SKU"
            className="h-11 w-full rounded-full bg-[var(--bg-cell)] pl-10 pr-4 text-[14px] text-[var(--label)] placeholder:text-[var(--placeholder)] shadow-[var(--shadow-card)] outline-none focus:ring-2 focus:ring-[var(--accent)]"
          />
        </div>
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          aria-label="Sort products"
          className="h-11 rounded-full bg-[var(--bg-cell)] px-4 text-[13px] font-medium text-[var(--label)] shadow-[var(--shadow-card)] outline-none focus:ring-2 focus:ring-[var(--accent)]"
        >
          <option value="name_asc">A–Z</option>
          <option value="price_asc">Price ↑</option>
          <option value="price_desc">Price ↓</option>
        </select>
      </div>

      {/* Category Pills */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        <button
          onClick={() => setCategoryId('')}
          className={`shrink-0 rounded-full px-4 py-2 text-[13px] font-medium transition-colors cursor-pointer ${
            categoryId === ''
              ? 'bg-[var(--accent-fill)] text-[var(--accent-fg)]'
              : 'bg-[var(--bg-cell)] text-[var(--label-2)]'
          }`}
        >
          All
        </button>
        {categories.map((c) => (
          <button
            key={c._id}
            onClick={() => setCategoryId(c._id)}
            className={`shrink-0 rounded-full px-4 py-2 text-[13px] font-medium transition-colors cursor-pointer ${
              categoryId === c._id
                ? 'bg-[var(--accent-fill)] text-[var(--accent-fg)]'
                : 'bg-[var(--bg-cell)] text-[var(--label-2)]'
            }`}
          >
            {c.name}
          </button>
        ))}
      </div>

      {loading ? (
        <PageLoader />
      ) : products.length === 0 ? (
        <EmptyState
          icon={<Package className="h-6 w-6" />}
          title="No products found"
          description="Try a different search term or category."
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {products.map((p) => {
            const displayPrice = p.wholesalePricePaise || p.sellingPricePaise;
            return (
              <Card key={p._id} onClick={() => openProduct(p)} className="flex gap-4 p-4">
                <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-[12px] bg-[var(--fill-2)]">
                  {p.images[0]?.url ? (
                    <img
                      src={p.images[0].url}
                      alt={p.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Package className="h-7 w-7 text-[var(--label-2)]" />
                  )}
                </div>
                <div className="flex min-w-0 flex-1 flex-col justify-between">
                  <div>
                    <p className="truncate text-[15px] font-semibold">{p.name}</p>
                    <p className="text-[12px] text-[var(--label-2)]">
                      {p.brand ? `${p.brand} · ` : ''}
                      MOQ {p.minOrderQty} {p.unit}
                    </p>
                    {p.variants.length > 0 && (
                      <p className="mt-0.5 text-[11px] font-medium text-[var(--accent-text)]">
                        {p.variants.filter((v) => v.isActive).length} variants
                      </p>
                    )}
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[15px] font-bold">
                      <Money paise={displayPrice} />
                      <span className="text-[11px] font-normal text-[var(--label-2)]">
                        /{p.unit}
                      </span>
                    </span>
                    <Badge tone={p.isAvailable ? 'green' : 'red'}>
                      {p.isAvailable ? 'Available' : 'Out'}
                    </Badge>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Floating Cart Bar */}
      {cart.length > 0 && (
        <div className="fixed bottom-20 left-1/2 z-20 w-[92%] max-w-md -translate-x-1/2">
          <button
            onClick={() => setCartOpen(true)}
            className="flex min-h-[52px] w-full items-center justify-between rounded-[16px] bg-[var(--accent-fill)] px-5 text-white shadow-lg cursor-pointer"
          >
            <span className="flex items-center gap-2 text-[15px] font-semibold">
              <ShoppingCart className="h-4 w-4" />
              {cart.length} {cart.length === 1 ? 'item' : 'items'}
            </span>
            <span className="text-[15px] font-bold">
              <Money paise={cartTotalPaise} /> · View Cart
            </span>
          </button>
        </div>
      )}

      {/* Product Detail Sheet */}
      <Sheet
        open={Boolean(selectedProduct)}
        onClose={() => setSelectedProduct(null)}
        title={selectedProduct?.name ?? 'Product'}
      >
        {selectedProduct && (
          <div className="space-y-4">
            {selectedProduct.images[0]?.url && (
              <img
                src={selectedProduct.images[0].url}
                alt={selectedProduct.name}
                className="h-48 w-full rounded-[14px] object-cover"
              />
            )}
            <p className="text-[14px] text-[var(--label-2)]">
              {selectedProduct.description || 'Wholesale supply item from Kalaa Enterprise.'}
            </p>
            <p className="text-[12px] text-[var(--label-2)]">
              SKU: {selectedProduct.sku} · Unit: {selectedProduct.unit}
            </p>

            {selectedProduct.variants.filter((v) => v.isActive).length > 0 && (
              <div>
                <p className="mb-2 text-[13px] font-semibold">Select Variant</p>
                <div className="grid grid-cols-2 gap-2">
                  {selectedProduct.variants
                    .filter((v) => v.isActive)
                    .map((v) => (
                      <button
                        key={v._id}
                        onClick={() => {
                          setSelectedVariantId(v._id);
                          setQty(v.minOrderQty || 1);
                        }}
                        className={`rounded-[12px] border p-2.5 text-left cursor-pointer ${
                          selectedVariantId === v._id
                            ? 'border-[var(--accent-fill)] bg-[var(--accent-soft)]'
                            : 'border-[var(--separator)] bg-[var(--bg-cell)]'
                        }`}
                      >
                        <p className="text-[13px] font-semibold">{v.label}</p>
                        <p className="text-[12px] text-[var(--label-2)]">
                          <Money paise={v.wholesalePricePaise || v.sellingPricePaise} />
                        </p>
                      </button>
                    ))}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between rounded-[14px] bg-[var(--fill-2)] p-3">
              <span className="text-[14px] font-medium">Quantity ({selectedProduct.unit})</span>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setQty((n) => Math.max(1, n - 1))}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--bg-cell)] cursor-pointer"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <input
                  type="number"
                  min={1}
                  value={qty}
                  onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))}
                  className="w-16 rounded-[8px] bg-[var(--bg-cell)] py-1 text-center text-[15px] font-semibold tabular-nums"
                />
                <button
                  onClick={() => setQty((n) => n + 1)}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--bg-cell)] cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>

            <Button
              size="lg"
              className="w-full"
              disabled={!selectedProduct.isAvailable}
              onClick={handleAddSelected}
            >
              {selectedProduct.isAvailable ? 'Add to Cart' : 'Currently Unavailable'}
            </Button>
          </div>
        )}
      </Sheet>

      {/* Cart & Checkout Sheet */}
      <Sheet open={cartOpen} onClose={() => setCartOpen(false)} title="Your Order Cart">
        {cart.length === 0 ? (
          <p className="py-8 text-center text-[14px] text-[var(--label-2)]">Your cart is empty.</p>
        ) : (
          <div className="space-y-4">
            <div className="divide-y divide-[var(--separator)]">
              {cart.map((item) => (
                <div key={item.key} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-semibold">
                      {item.name}
                      {item.variantLabel ? ` · ${item.variantLabel}` : ''}
                    </p>
                    <p className="text-[12px] text-[var(--label-2)]">
                      <Money paise={item.unitPricePaise} /> / {item.unit}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => updateCartQty(item.key, item.quantity - 1)}
                      aria-label={`Decrease quantity of ${item.name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--fill-2)] transition-colors hover:bg-[var(--fill-hover)] cursor-pointer"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-8 text-center text-[14px] font-medium tabular-nums">
                      {item.quantity}
                    </span>
                    <button
                      onClick={() => updateCartQty(item.key, item.quantity + 1)}
                      aria-label={`Increase quantity of ${item.name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--fill-2)] transition-colors hover:bg-[var(--fill-hover)] cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => removeFromCart(item.key)}
                      aria-label={`Remove ${item.name} from cart`}
                      className="ml-1 rounded-[var(--radius-sm)] p-1.5 text-[var(--status-red)] transition-colors hover:bg-[var(--status-red-bg)] cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <Textarea
              label="Order Notes (optional)"
              placeholder="Delivery instructions, urgent items, etc."
              value={orderNotes}
              onChange={(e) => setOrderNotes(e.target.value)}
            />

            <div className="rounded-[14px] bg-[var(--fill-2)] p-3.5">
              <div className="flex items-center justify-between text-[16px] font-bold">
                <span>Order Total</span>
                <Money paise={cartTotalPaise} />
              </div>
              <p className="mt-1 text-[12px] text-[var(--label-2)]">
                Prices are subject to final confirmation by Kalaa Enterprise.
              </p>
            </div>

            <Button size="lg" className="w-full" loading={submitting} onClick={handlePlaceOrder}>
              Confirm & Place Order
            </Button>
          </div>
        )}
      </Sheet>
    </div>
  );
}

/* ─── 3. Customer Orders ──────────────────────────────────────────────────── */

export function CustomerOrdersPage() {
  const { liveTick, toast } = useApp();
  const navigate = useNavigate();
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<{
    order: OrderRow;
    items: Array<{
      _id: string;
      productSnapshot: { name: string; variantLabel?: string; unit: string };
      orderedQty: number;
      dispatchedQty: number;
      deliveredQty: number;
      remainingQty: number;
      unitPricePaise: number;
      lineTotalPaise: number;
    }>;
    invoice?: { _id: string; invoiceNumber: string };
  } | null>(null);

  const load = useCallback(async () => {
    try {
      const list = await apiRequest<OrderRow[]>('/api/v1/orders');
      setOrders(list);
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load, liveTick]);

  const openOrder = (id: string) => {
    navigate(`/customer/orders/${id}`);
  };

  const handleCancel = async (id: string) => {
    try {
      await apiRequest(`/api/v1/orders/${id}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Cancelled by customer' }),
      });
      toast('Order cancelled', 'info');
      setDetail(null);
      load();
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  if (loading) return <PageLoader />;

  return (
    <div className="space-y-3">
      <h1 className="px-1 text-[22px] font-bold">My Orders</h1>
      {orders.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="h-6 w-6" />}
          title="No orders yet"
          description="Your order history will appear here once you place an order."
        />
      ) : (
        orders.map((o) => (
          <Card key={o._id} onClick={() => openOrder(o._id)}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[15px] font-semibold tabular-nums">{o.orderNumber}</p>
                <p className="text-[12px] text-[var(--label-2)]">
                  {new Date(o.createdAt).toLocaleString('en-IN')}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[16px] font-bold">
                  <Money paise={o.totalPaise} />
                </p>
              </div>
            </div>
            <div className="mt-2.5 flex items-center justify-between gap-2">
              <div className="flex gap-1.5">
                <Badge tone={orderStatusTone(o.status)}>
                  {ORDER_STATUS_LABELS[o.status] ?? o.status}
                </Badge>
                <Badge tone={orderStatusTone(o.paymentStatus)}>
                  {PAYMENT_STATUS_LABELS[o.paymentStatus] ?? o.paymentStatus}
                </Badge>
              </div>
              <ChevronRight className="h-4 w-4 text-[var(--label-2)]" />
            </div>
          </Card>
        ))
      )}

      <Sheet
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail?.order.orderNumber ?? 'Order Detail'}
      >
        {detail && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Badge tone={orderStatusTone(detail.order.status)}>
                {ORDER_STATUS_LABELS[detail.order.status]}
              </Badge>
              <Badge tone={orderStatusTone(detail.order.paymentStatus)}>
                {PAYMENT_STATUS_LABELS[detail.order.paymentStatus]}
              </Badge>
            </div>
            <div className="divide-y divide-[var(--separator)] rounded-[14px] bg-[var(--fill-2)] px-3.5">
              {detail.items.map((item) => (
                <div key={item._id} className="py-3">
                  <div className="flex justify-between gap-2">
                    <p className="text-[14px] font-semibold">
                      {item.productSnapshot.name}
                      {item.productSnapshot.variantLabel
                        ? ` (${item.productSnapshot.variantLabel})`
                        : ''}
                    </p>
                    <p className="text-[14px] font-semibold">
                      <Money paise={item.lineTotalPaise} />
                    </p>
                  </div>
                  <p className="mt-1 text-[12px] text-[var(--label-2)] tabular-nums">
                    Ordered: {item.orderedQty} · Delivered: {item.deliveredQty} · Remaining:{' '}
                    {item.remainingQty} {item.productSnapshot.unit}
                  </p>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between text-[16px] font-bold">
              <span>Total Amount</span>
              <Money paise={detail.order.totalPaise} />
            </div>
            {detail.invoice && (
              <Button
                variant="secondary"
                className="w-full"
                onClick={() =>
                  downloadAuthorizedFile(
                    `/api/v1/finance/invoices/${detail.invoice!._id}/pdf`,
                    `${detail.invoice!.invoiceNumber}.pdf`,
                  )
                }
              >
                <Download className="h-4 w-4" /> Download Invoice ({detail.invoice.invoiceNumber})
              </Button>
            )}
            {detail.order.status === 'NEW_ORDER' && (
              <Button
                variant="danger"
                className="w-full"
                onClick={() => handleCancel(detail.order._id)}
              >
                Cancel Order
              </Button>
            )}
          </div>
        )}
      </Sheet>
    </div>
  );
}

/* ─── 4. Customer Payment Ledger (READ-ONLY) ──────────────────────────────── */

export function CustomerPaymentsPage() {
  const { liveTick, toast } = useApp();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<{
    summary: {
      totalBilledPaise: number;
      totalPaidPaise: number;
      outstandingPaise: number;
    };
    invoices: Array<{
      _id: string;
      invoiceNumber: string;
      issuedAt: string;
      grandTotalPaise: number;
      amountPaidPaise: number;
      outstandingPaise: number;
      status: string;
    }>;
    ledger: Array<{
      _id: string;
      refNumber: string;
      description: string;
      debitPaise: number;
      creditPaise: number;
      runningBalancePaise: number;
      entryDate: string;
    }>;
  } | null>(null);

  const load = useCallback(async () => {
    try {
      const resp = await apiRequest<typeof data>('/api/v1/finance/customer/ledger');
      setData(resp);
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load, liveTick]);

  if (loading) return <PageLoader />;
  if (!data) return null;

  return (
    <div className="space-y-4">
      <h1 className="px-1 text-[22px] font-bold">My Account & Ledger</h1>
      <Card className="p-5">
        <div className="grid grid-cols-3 gap-3 text-center">
          <div>
            <p className="text-[11px] text-[var(--label-2)]">Total Billing</p>
            <p className="mt-1 text-[14px] font-bold">
              <Money paise={data.summary.totalBilledPaise} compact />
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[var(--label-2)]">Total Paid</p>
            <p className="mt-1 text-[14px] font-bold text-[var(--status-green)]">
              <Money paise={data.summary.totalPaidPaise} compact />
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[var(--label-2)]">Outstanding</p>
            <p className="mt-1 text-[14px] font-bold text-[var(--status-red)]">
              <Money paise={Math.max(0, data.summary.outstandingPaise)} compact />
            </p>
          </div>
        </div>
        <p className="mt-3 text-center text-[11px] text-[var(--label-2)]">
          Read-only financial statement maintained by Kalaa Enterprise.
        </p>
      </Card>

      {/* Invoices */}
      <div className="space-y-2.5">
        <h2 className="px-1 text-[17px] font-semibold">Invoices</h2>
        {data.invoices.length === 0 ? (
          <Card>
            <p className="text-center text-[14px] text-[var(--label-2)]">No invoices issued yet.</p>
          </Card>
        ) : (
          data.invoices.map((inv) => (
            <Card key={inv._id}>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[15px] font-semibold tabular-nums">{inv.invoiceNumber}</p>
                  <p className="text-[12px] text-[var(--label-2)]">
                    {new Date(inv.issuedAt).toLocaleDateString('en-IN')}
                  </p>
                </div>
                <div className="text-right">
                  <Badge tone={orderStatusTone(inv.status)}>{inv.status}</Badge>
                </div>
              </div>
              <div className="mt-2.5 grid grid-cols-3 gap-2 border-t border-[var(--separator)] pt-2.5 text-[12px]">
                <div>
                  <span className="text-[var(--label-2)]">Amount</span>
                  <p className="font-semibold">
                    <Money paise={inv.grandTotalPaise} />
                  </p>
                </div>
                <div>
                  <span className="text-[var(--label-2)]">Paid</span>
                  <p className="font-semibold text-[var(--status-green)]">
                    <Money paise={inv.amountPaidPaise} />
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-[var(--label-2)]">Balance</span>
                  <p className="font-semibold text-[var(--status-red)]">
                    <Money paise={inv.outstandingPaise} />
                  </p>
                </div>
              </div>
              <Button
                variant="secondary"
                size="sm"
                className="mt-3 w-full"
                onClick={() =>
                  downloadAuthorizedFile(
                    `/api/v1/finance/invoices/${inv._id}/pdf`,
                    `${inv.invoiceNumber}.pdf`,
                  )
                }
              >
                <Download className="h-3.5 w-3.5" /> Download PDF
              </Button>
            </Card>
          ))
        )}
      </div>

      {/* Transaction Ledger */}
      <div className="space-y-2.5">
        <h2 className="px-1 text-[17px] font-semibold">Transaction History</h2>
        {data.ledger.length === 0 ? (
          <Card>
            <p className="text-center text-[14px] text-[var(--label-2)]">No transactions yet.</p>
          </Card>
        ) : (
          <Card className="divide-y divide-[var(--separator)] p-0">
            {data.ledger.map((e) => (
              <div key={e._id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-semibold">{e.description}</p>
                  <p className="text-[12px] text-[var(--label-2)]">
                    {e.refNumber} · {new Date(e.entryDate).toLocaleDateString('en-IN')}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  {e.debitPaise > 0 && (
                    <p className="text-[14px] font-semibold text-[var(--status-red)]">
                      +<Money paise={e.debitPaise} />
                    </p>
                  )}
                  {e.creditPaise > 0 && (
                    <p className="text-[14px] font-semibold text-[var(--status-green)]">
                      -<Money paise={e.creditPaise} />
                    </p>
                  )}
                  <p className="text-[11px] text-[var(--label-2)]">
                    Bal: <Money paise={e.runningBalancePaise} />
                  </p>
                </div>
              </div>
            ))}
          </Card>
        )}
      </div>
    </div>
  );
}

/* ─── 5. Customer Profile & Notifications ─────────────────────────────────── */

export function CustomerProfilePage() {
  const { user, logout, theme, toggleTheme, toast } = useApp();
  const navigate = useNavigate();
  const [notifs, setNotifs] = useState<
    Array<{ _id: string; title: string; body: string; createdAt: string; isRead: boolean }>
  >([]);
  const [currPwd, setCurrPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);

  useEffect(() => {
    apiRequest<{ notifications: typeof notifs }>('/api/v1/notifications')
      .then((r) => setNotifs(r.notifications))
      .catch(() => undefined);
  }, []);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPwd(true);
    try {
      await apiRequest('/api/v1/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword: currPwd, newPassword: newPwd }),
      });
      setCurrPwd('');
      setNewPwd('');
      toast('Password updated', 'success');
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <div className="space-y-4">
      <h1 className="px-1 text-[20px] font-semibold tracking-[-0.01em] lg:text-[24px]">Account</h1>

      <Card className="space-y-2">
        <p className="text-[12px] font-medium text-[var(--label-2)]">
          Business account (read-only)
        </p>
        <p className="text-[18px] font-semibold">{user?.companyName}</p>
        <p className="text-[15px]">{user?.name}</p>
        <p className="text-[14px] text-[var(--label-2)]">
          ID: {user?.customerCode} · Mobile: {user?.mobile}
        </p>
        <p className="pt-1 text-[12px] text-[var(--label-2)]">
          To change registered details, please contact Kalaa Enterprise.
        </p>
      </Card>

      <Card onClick={() => navigate('/customer/payments')} className="p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--bg-grouped)] text-[var(--label)]">
              <Wallet className="h-4 w-4" strokeWidth={1.75} />
            </div>
            <div>
              <p className="text-[14px] font-semibold leading-tight">Payment ledger</p>
              <p className="text-[12px] text-[var(--label-2)]">Invoices, payments, and balance history</p>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-[var(--label-2)]" />
        </div>
      </Card>

      <PushOptInCard />

      <SessionsCard />

      <Card>
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[15px] font-semibold">Appearance</p>
            <p className="text-[13px] text-[var(--label-2)]">
              {theme === 'light' ? 'Light theme' : 'Dark theme'}
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={toggleTheme}>
            {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            {theme === 'light' ? 'Dark' : 'Light'}
          </Button>
        </div>
      </Card>

      <Card>
        <form onSubmit={handlePasswordChange} className="space-y-3">
          <p className="text-[15px] font-semibold">Change Password</p>
          <Input
            type="password"
            placeholder="Current password"
            value={currPwd}
            onChange={(e) => setCurrPwd(e.target.value)}
            required
          />
          <Input
            type="password"
            placeholder="New password (min 8 chars)"
            value={newPwd}
            onChange={(e) => setNewPwd(e.target.value)}
            required
          />
          <Button type="submit" variant="secondary" loading={savingPwd} className="w-full">
            Update Password
          </Button>
        </form>
      </Card>

      <div className="space-y-2">
        <h2 className="px-1 text-[17px] font-semibold">Recent Notifications</h2>
        {notifs.length === 0 ? (
          <Card>
            <p className="text-center text-[14px] text-[var(--label-2)]">No notifications yet.</p>
          </Card>
        ) : (
          <Card className="divide-y divide-[var(--separator)] p-0">
            {notifs.slice(0, 15).map((n) => (
              <div key={n._id} className="px-4 py-3">
                <p className="text-[14px] font-semibold">{n.title}</p>
                <p className="mt-0.5 text-[13px] text-[var(--label-2)]">{n.body}</p>
                <p className="mt-1 text-[11px] text-[var(--label-2)]">
                  {new Date(n.createdAt).toLocaleString('en-IN')}
                </p>
              </div>
            ))}
          </Card>
        )}
      </div>

      <Button variant="danger" className="w-full" onClick={logout}>
        <LogOut className="h-4 w-4" /> Sign Out
      </Button>
    </div>
  );
}
