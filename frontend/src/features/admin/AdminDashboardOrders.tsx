import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  RiFileTextLine,
  RiTruckLine,
  RiDownloadLine,
  RiArrowRightSLine,
  RiErrorWarningLine,
  RiEyeLine,
  RiEyeOffLine,
  RiWallet3Line,
  RiFileList3Line,
} from '@remixicon/react';
import {
  ORDER_STATUS_LABELS,
  ORDER_STATUS_TRANSITIONS,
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
  Sheet,
  Textarea,
  orderStatusTone,
} from '../../components/ui';
import { PushOptInCard } from '../../components/PushCard';
import { OrderVolumeChart } from '../../components/OrderVolumeChart';

interface OrderSummary {
  _id: string;
  orderNumber: string;
  customerSnapshot: { name: string; companyName: string; mobile: string; customerCode: string };
  totalPaise: number;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  createdAt: string;
}

export function AdminDashboardPage() {
  const { liveTick, toast } = useApp();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [hideBalance, setHideBalance] = useState(false);
  const [stats, setStats] = useState<{
    totalCustomers: number;
    pendingApprovals: number;
    totalProducts: number;
    totalOrders: number;
    newOrders: number;
    processingOrders: number;
    deliveredOrders: number;
    totalSalesPaise: number;
    totalPaymentsReceivedPaise: number;
    totalOutstandingPaise: number;
    recentOrders: OrderSummary[];
  } | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await apiRequest<typeof stats>('/api/v1/settings/dashboard');
      setStats(data);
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
  if (!stats) return null;

  const collectionPct =
    stats.totalSalesPaise > 0
      ? Math.min(100, Math.round((stats.totalPaymentsReceivedPaise / stats.totalSalesPaise) * 100))
      : 0;

  return (
    <div className="space-y-4 lg:space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 lg:hidden">
        <span className="text-[13px] font-semibold text-text-primary">Your account</span>
        <div className="flex items-center gap-2">
          {stats.pendingApprovals > 0 && (
            <Button size="sm" variant="secondary" onClick={() => navigate('/admin/customers')}>
              <RiErrorWarningLine className="h-4 w-4 text-status-orange-text" />
              {stats.pendingApprovals} Pending
            </Button>
          )}
          <button
            type="button"
            onClick={() => navigate('/admin/payments')}
            className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-text-secondary cursor-pointer"
          >
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-text-primary text-background-primary-default text-[13px] leading-none">
              +
            </span>
            Add payment
          </button>
        </div>
      </div>

      {/* 12-Column Desktop Bento Grid (stacked cleanly on mobile) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start lg:gap-6">
        {/* Left 7 Columns: Glossy Account Card + Collection Rate + Recent Orders */}
        <div className="space-y-4 lg:col-span-7 lg:space-y-5">
          {/* Glossy Black Account Card */}
          <div className="fintech-black-card rounded-[20px] p-4 shadow-md sm:rounded-[22px] sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold tracking-wider uppercase text-white/65">
                  Kalaa Ledger · Outstanding
                </p>
                <div className="mt-1.5 flex items-center gap-2">
                  <span className="text-[28px] font-semibold leading-none tracking-[-0.02em] tabular-nums text-white sm:text-[34px]">
                    {hideBalance ? '₹ ••••••' : <Money paise={stats.totalOutstandingPaise} compact animate />}
                  </span>
                  <button
                    type="button"
                    onClick={() => setHideBalance((v) => !v)}
                    aria-label={hideBalance ? 'Show amounts' : 'Hide amounts'}
                    className="flex h-8 w-8 items-center justify-center rounded-full text-white/70 transition-opacity hover:text-white cursor-pointer"
                  >
                    {hideBalance ? <RiEyeLine className="h-4 w-4" /> : <RiEyeOffLine className="h-4 w-4" />}
                  </button>
                </div>
                <p className="mt-1.5 text-[12px] text-white/70 tabular-nums">
                  Sales: {hideBalance ? '••••' : <Money paise={stats.totalSalesPaise} compact animate />} · Received:{' '}
                  {hideBalance ? '••••' : <Money paise={stats.totalPaymentsReceivedPaise} compact animate />}
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/admin/payments')}
                className="shrink-0 rounded-full bg-white px-3.5 py-1.5 text-[12px] font-semibold text-[#111318] transition-opacity hover:opacity-90 cursor-pointer"
              >
                Ledger
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:mt-5 sm:gap-3">
              <button
                type="button"
                onClick={() => navigate('/admin/payments')}
                className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl bg-white px-3 text-[13px] font-semibold text-[#111318] transition-opacity hover:opacity-90 sm:min-h-[44px] sm:text-[14px] cursor-pointer"
              >
                <RiWallet3Line className="h-4 w-4 shrink-0" />
                Add payment
              </button>
              <button
                type="button"
                onClick={() => navigate('/admin/orders')}
                className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl bg-white/15 px-3 text-[13px] font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/25 sm:min-h-[44px] sm:text-[14px] cursor-pointer"
              >
                <RiFileList3Line className="h-4 w-4 shrink-0" />
                View orders
              </button>
            </div>
          </div>

          {/* Collection Rate Progress Bar (clean on canvas on mobile, card on desktop) */}
          <div className="space-y-2 px-0.5 lg:rounded-[20px] lg:bg-[var(--fintech-surface)] lg:p-5 lg:shadow-[var(--fintech-card-shadow)]">
            <div className="flex items-center justify-between text-[13px] font-semibold text-text-primary">
              <span>Collection Rate</span>
              <span className="tabular-nums">{collectionPct}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full border border-border-default bg-[var(--fintech-surface)] lg:border-0 lg:bg-[var(--fintech-surface-soft)]">
              <div
                className="h-full rounded-full bg-text-primary transition-[width] duration-500"
                style={{ width: `${collectionPct}%` }}
              />
            </div>
          </div>

          {/* Mobile Business Overview Bento Card (exact match to preview Screen 1) */}
          <div className="space-y-3 rounded-[22px] bg-[var(--fintech-surface)] p-3.5 shadow-[var(--fintech-card-shadow)] lg:hidden">
            <div className="flex items-center justify-between px-0.5">
              <span className="text-[13px] font-semibold text-text-primary">Business Overview</span>
              <span className="text-[11px] font-medium text-text-secondary">
                {stats.totalCustomers} clients · {stats.totalProducts} products
              </span>
            </div>
            <div className="grid grid-cols-5 gap-2.5">
              <div
                onClick={() => navigate('/admin/payments')}
                role="button"
                tabIndex={0}
                className="fintech-black-card col-span-3 flex cursor-pointer items-center justify-between rounded-2xl p-3.5"
              >
                <div>
                  <div className="text-[22px] font-bold leading-none text-white tabular-nums">
                    {collectionPct}%
                  </div>
                  <div className="mt-1 text-[11px] text-white/75">Collected</div>
                </div>
                <RiWallet3Line className="h-7 w-7 text-white/80" />
              </div>
              <button
                type="button"
                onClick={() => navigate('/admin/orders')}
                className="col-span-2 flex flex-col items-center justify-center gap-1 rounded-2xl bg-[var(--fintech-surface-soft)] p-3 text-center cursor-pointer"
              >
                <span className="text-[20px] font-bold leading-none text-text-primary tabular-nums">
                  {stats.newOrders}
                </span>
                <span className="text-[11px] font-semibold text-text-secondary">New Orders</span>
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => navigate('/admin/orders')}
                className="flex flex-col items-center justify-center gap-1.5 rounded-2xl bg-[var(--fintech-surface-soft)] py-3 text-[11px] font-semibold text-text-primary cursor-pointer"
              >
                <RiFileList3Line className="h-4.5 w-4.5" />
                <span>Orders</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('/admin/products')}
                className="flex flex-col items-center justify-center gap-1.5 rounded-2xl bg-[var(--fintech-surface-soft)] py-3 text-[11px] font-semibold text-text-primary cursor-pointer"
              >
                <RiFileTextLine className="h-4.5 w-4.5" />
                <span>Products</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('/admin/payments')}
                className="flex flex-col items-center justify-center gap-1.5 rounded-2xl bg-[var(--fintech-surface-soft)] py-3 text-[11px] font-semibold text-text-primary cursor-pointer"
              >
                <RiWallet3Line className="h-4.5 w-4.5" />
                <span>Ledger</span>
              </button>
            </div>
          </div>

          <div className="lg:hidden">
            <PushOptInCard />
          </div>

          {/* Recent Orders */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-[17px] font-semibold lg:text-[18px]">Recent Orders</h2>
              <button
                onClick={() => navigate('/admin/orders')}
                className="text-[14px] font-medium text-status-blue-text cursor-pointer"
              >
                View All
              </button>
            </div>

            {stats.recentOrders.length === 0 ? (
              <EmptyState
                icon={<RiFileTextLine className="h-6 w-6" />}
                title="No orders yet"
                description="New customer orders will appear here live."
              />
            ) : (
              <>
                <div className="hidden overflow-hidden rounded-[20px] bg-[var(--fintech-surface)] shadow-[var(--fintech-card-shadow)] lg:block">
                  <table className="w-full text-left text-[14px]">
                    <thead className="border-b border-separator-border text-[12px] font-medium text-text-secondary">
                      <tr>
                        <th className="px-5 py-3.5">Order ID</th>
                        <th className="px-5 py-3.5">Customer</th>
                        <th className="px-5 py-3.5">Date</th>
                        <th className="px-5 py-3.5 text-right">Amount</th>
                        <th className="px-5 py-3.5 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-separator-border">
                      {stats.recentOrders.map((order) => (
                        <tr
                          key={order._id}
                          onClick={() => navigate('/admin/orders')}
                          className="cursor-pointer transition-colors hover:bg-background-secondary-default"
                        >
                          <td className="px-5 py-3.5 doc-code font-semibold">{order.orderNumber}</td>
                          <td className="px-5 py-3.5">
                            <p className="font-medium text-text-primary">
                              {order.customerSnapshot.companyName}
                            </p>
                            <p className="text-[12px] text-text-secondary">
                              {order.customerSnapshot.name}
                            </p>
                          </td>
                          <td className="px-5 py-3.5 text-text-secondary tabular-nums">
                            {new Date(order.createdAt).toLocaleDateString('en-IN')}
                          </td>
                          <td className="px-5 py-3.5 text-right font-semibold">
                            <Money paise={order.totalPaise} />
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <Badge tone={orderStatusTone(order.status)}>
                              {ORDER_STATUS_LABELS[order.status]}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="space-y-2.5 lg:hidden">
                  {stats.recentOrders.map((order) => (
                    <Card
                      key={order._id}
                      onClick={() => navigate('/admin/orders')}
                      className={
                        order.status === 'NEW_ORDER'
                          ? 'border-border-focus/40'
                          : ''
                      }
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="doc-code text-[15px] font-semibold">
                              {order.orderNumber}
                            </span>
                            {order.status === 'NEW_ORDER' && <Badge tone="blue">NEW</Badge>}
                          </div>
                          <p className="truncate text-[13px] text-text-secondary">
                            {order.customerSnapshot.companyName} · {order.customerSnapshot.name}
                          </p>
                          <p className="text-[11px] text-text-secondary">
                            {new Date(order.createdAt).toLocaleString('en-IN')}
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="text-[15px] font-semibold">
                            <Money paise={order.totalPaise} />
                          </p>
                          <div className="mt-1">
                            <Badge tone={orderStatusTone(order.status)}>
                              {ORDER_STATUS_LABELS[order.status]}
                            </Badge>
                          </div>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Right 5 Columns (Desktop): 2x2 Bento KPIs + Live Order Volume + Push */}
        <div className="hidden space-y-5 lg:col-span-5 lg:block">
          <div className="grid grid-cols-2 gap-3.5">
            <div
              onClick={() => navigate('/admin/orders')}
              role="button"
              tabIndex={0}
              className="fintech-black-card cursor-pointer rounded-2xl p-4 shadow-xs transition-opacity hover:opacity-95"
            >
              <p className="text-[26px] font-semibold leading-none text-white tabular-nums">
                {stats.newOrders}
              </p>
              <p className="mt-2 text-[12.5px] text-white/75">New orders</p>
            </div>
            <Card className="p-4" onClick={() => navigate('/admin/orders')}>
              <p className="text-[26px] font-semibold leading-none tabular-nums">{stats.processingOrders}</p>
              <p className="mt-2 text-[12.5px] text-text-secondary">In progress</p>
            </Card>
            <Card className="p-4" onClick={() => navigate('/admin/customers')}>
              <p className="text-[26px] font-semibold leading-none tabular-nums">{stats.totalCustomers}</p>
              <p className="mt-2 text-[12.5px] text-text-secondary">Customers</p>
            </Card>
            <Card className="p-4" onClick={() => navigate('/admin/products')}>
              <p className="text-[26px] font-semibold leading-none tabular-nums">{stats.totalProducts}</p>
              <p className="mt-2 text-[12.5px] text-text-secondary">Active products</p>
            </Card>
          </div>

          <OrderVolumeChart orders={stats.recentOrders} />
          <PushOptInCard />
        </div>
      </div>
    </div>
  );
}

/* ─── Admin Orders + Delivery + Invoice ───────────────────────────────────── */

export function AdminOrdersPage() {
  const { liveTick, toast } = useApp();
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [detail, setDetail] = useState<{
    order: OrderSummary & { customerNotes?: string; internalNotes?: string };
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
    invoice?: { _id: string; invoiceNumber: string; outstandingPaise: number };
  } | null>(null);
  const [deliveryInputs, setDeliveryInputs] = useState<
    Record<string, { dispatchedQty: number; deliveredQty: number }>
  >({});
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const params = statusFilter !== 'ALL' ? `?status=${statusFilter}` : '';
      const list = await apiRequest<OrderSummary[]>(`/api/v1/orders${params}`);
      setOrders(list);
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, toast]);

  useEffect(() => {
    load();
  }, [load, liveTick]);

  const openOrder = async (id: string) => {
    const resp = await apiRequest<typeof detail>(`/api/v1/orders/${id}`);
    setDetail(resp);
    const map: Record<string, { dispatchedQty: number; deliveredQty: number }> = {};
    resp?.items.forEach((i) => {
      map[i._id] = { dispatchedQty: 0, deliveredQty: 0 };
    });
    setDeliveryInputs(map);
    setDeliveryNotes('');
  };

  const changeStatus = async (status: OrderStatus) => {
    if (!detail) return;
    setBusy(true);
    try {
      await apiRequest(`/api/v1/orders/${detail.order._id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      toast(`Order updated to ${ORDER_STATUS_LABELS[status]}`, 'success');
      await openOrder(detail.order._id);
      load();
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const recordDelivery = async () => {
    if (!detail) return;
    const items = Object.entries(deliveryInputs)
      .map(([orderItemId, v]) => ({
        orderItemId,
        dispatchedQty: Number(v.dispatchedQty) || 0,
        deliveredQty: Number(v.deliveredQty) || 0,
      }))
      .filter((i) => i.dispatchedQty > 0 || i.deliveredQty > 0);
    if (items.length === 0) {
      toast('Enter dispatched or delivered quantity first', 'error');
      return;
    }
    setBusy(true);
    try {
      await apiRequest(`/api/v1/orders/${detail.order._id}/deliveries`, {
        method: 'POST',
        body: JSON.stringify({
          deliveryDate: new Date().toISOString().slice(0, 10),
          notes: deliveryNotes,
          items,
        }),
      });
      toast('Delivery recorded', 'success');
      await openOrder(detail.order._id);
      load();
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const generateInvoice = async () => {
    if (!detail) return;
    setBusy(true);
    try {
      await apiRequest('/api/v1/finance/invoices', {
        method: 'POST',
        body: JSON.stringify({ orderId: detail.order._id }),
      });
      toast('Invoice issued & added to customer ledger', 'success');
      await openOrder(detail.order._id);
      load();
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const filters = ['ALL', 'NEW_ORDER', 'CONFIRMED', 'PROCESSING', 'DISPATCHED', 'PARTIALLY_DELIVERED', 'DELIVERED', 'CANCELLED'];

  return (
    <div className="space-y-4">
      <h1 className="text-[24px] font-bold">Orders</h1>

      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
        {filters.map((f) => (
          <button
            key={f}
            onClick={() => setStatusFilter(f)}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-[12px] font-semibold cursor-pointer ${
              statusFilter === f
                ? 'bg-text-primary text-white'
                : 'bg-background-primary-default text-text-secondary'
            }`}
          >
            {f === 'ALL' ? 'All' : ORDER_STATUS_LABELS[f as OrderStatus]}
          </button>
        ))}
      </div>

      {loading ? (
        <PageLoader />
      ) : orders.length === 0 ? (
        <EmptyState icon={<RiFileTextLine className="h-6 w-6" />} title="No orders in this filter" />
      ) : (
        <div className="space-y-2.5">
          {orders.map((o) => (
            <Card key={o._id} onClick={() => openOrder(o._id)}>
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[15px] font-bold tabular-nums">{o.orderNumber}</p>
                  <p className="truncate text-[13px] text-text-secondary">
                    {o.customerSnapshot.companyName} · {o.customerSnapshot.mobile}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <div className="text-right">
                    <p className="text-[15px] font-bold">
                      <Money paise={o.totalPaise} />
                    </p>
                    <div className="mt-1 flex gap-1 justify-end">
                      <Badge tone={orderStatusTone(o.status)}>
                        {ORDER_STATUS_LABELS[o.status]}
                      </Badge>
                    </div>
                  </div>
                  <RiArrowRightSLine className="h-4 w-4 text-text-secondary" />
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Sheet
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail?.order.orderNumber ?? 'Order'}
      >
        {detail && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-background-primary-default p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[12px] text-text-secondary">Order ID</p>
                  <CopyCode code={detail.order.orderNumber} />
                </div>
                <Badge tone={orderStatusTone(detail.order.status)}>
                  {ORDER_STATUS_LABELS[detail.order.status]}
                </Badge>
              </div>
              <OrderStepper status={detail.order.status} />
            </div>

            <div className="rounded-2xl bg-background-primary-default p-4 text-[13px] space-y-1.5">
              <div className="flex justify-between gap-2">
                <span className="text-text-secondary">Company</span>
                <span className="font-medium text-right">{detail.order.customerSnapshot.companyName}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-text-secondary">Customer</span>
                <span className="font-medium text-right">{detail.order.customerSnapshot.name}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-text-secondary">Mobile</span>
                <span className="doc-code font-medium text-right">{detail.order.customerSnapshot.mobile}</span>
              </div>
              {detail.order.customerNotes && (
                <div className="flex justify-between gap-2 pt-1 border-t border-separator-border">
                  <span className="text-text-secondary">Note</span>
                  <span className="font-medium text-right">{detail.order.customerNotes}</span>
                </div>
              )}
            </div>

            {/* Status Transitions */}
            <div>
              <p className="mb-2 text-[12px] font-medium text-text-secondary">
                Current: {ORDER_STATUS_LABELS[detail.order.status]} ·{' '}
                {PAYMENT_STATUS_LABELS[detail.order.paymentStatus]}
              </p>
              <div className="flex flex-wrap gap-2">
                {ORDER_STATUS_TRANSITIONS[detail.order.status].map((next) => (
                  <Button
                    key={next}
                    size="sm"
                    variant={next === 'CANCELLED' ? 'danger' : 'primary'}
                    loading={busy}
                    onClick={() => changeStatus(next)}
                  >
                    Mark {ORDER_STATUS_LABELS[next]}
                  </Button>
                ))}
              </div>
            </div>

            {/* Items & Partial Delivery */}
            <div className="space-y-2.5">
              <p className="flex items-center gap-1.5 text-[14px] font-semibold">
                <RiTruckLine className="h-4 w-4" /> Items & Partial Delivery
              </p>
              {detail.items.map((item) => (
                <div key={item._id} className="rounded-[12px] border border-separator-border p-3">
                  <div className="flex justify-between gap-2 text-[14px] font-semibold">
                    <span>
                      {item.productSnapshot.name}
                      {item.productSnapshot.variantLabel
                        ? ` (${item.productSnapshot.variantLabel})`
                        : ''}
                    </span>
                    <Money paise={item.lineTotalPaise} />
                  </div>
                  <p className="mt-0.5 text-[12px] text-text-secondary tabular-nums">
                    Ordered: {item.orderedQty} · Dispatched: {item.dispatchedQty} · Delivered:{' '}
                    {item.deliveredQty} · Remaining: {item.remainingQty}{' '}
                    {item.productSnapshot.unit}
                  </p>
                  {detail.order.status !== 'CANCELLED' && item.remainingQty > 0 && (
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <Input
                        label="Add Dispatched"
                        type="number"
                        min={0}
                        value={deliveryInputs[item._id]?.dispatchedQty ?? 0}
                        onChange={(e) =>
                          setDeliveryInputs((prev) => ({
                            ...prev,
                            [item._id]: {
                              dispatchedQty: Number(e.target.value),
                              deliveredQty: prev[item._id]?.deliveredQty ?? 0,
                            },
                          }))
                        }
                      />
                      <Input
                        label="Add Delivered"
                        type="number"
                        min={0}
                        max={item.remainingQty}
                        value={deliveryInputs[item._id]?.deliveredQty ?? 0}
                        onChange={(e) =>
                          setDeliveryInputs((prev) => ({
                            ...prev,
                            [item._id]: {
                              dispatchedQty: prev[item._id]?.dispatchedQty ?? 0,
                              deliveredQty: Number(e.target.value),
                            },
                          }))
                        }
                      />
                    </div>
                  )}
                </div>
              ))}
              {detail.order.status !== 'CANCELLED' &&
                detail.items.some((i) => i.remainingQty > 0) && (
                  <>
                    <Textarea
                      placeholder="Delivery notes (vehicle #, driver, etc.)"
                      value={deliveryNotes}
                      onChange={(e) => setDeliveryNotes(e.target.value)}
                    />
                    <Button variant="secondary" className="w-full" loading={busy} onClick={recordDelivery}>
                      Record Delivery Update
                    </Button>
                  </>
                )}
            </div>

            {/* Invoice */}
            <div className="border-t border-separator-border pt-3">
              {detail.invoice ? (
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
                  <RiDownloadLine className="h-4 w-4" /> RiDownloadLine Invoice ({detail.invoice.invoiceNumber})
                </Button>
              ) : (
                detail.order.status !== 'CANCELLED' && (
                  <Button className="w-full" loading={busy} onClick={generateInvoice}>
                    <RiFileTextLine className="h-4 w-4" /> Generate Invoice (Add to Ledger)
                  </Button>
                )
              )}
            </div>
          </div>
        )}
      </Sheet>
    </div>
  );
}
