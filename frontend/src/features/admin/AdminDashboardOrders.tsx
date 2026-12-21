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

  return (
    <div className="space-y-3.5 lg:space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-[20px] font-semibold leading-tight tracking-[-0.01em] lg:text-[24px]">Dashboard</h1>
        {stats.pendingApprovals > 0 && (
          <Button size="sm" variant="secondary" onClick={() => navigate('/admin/customers')}>
            <RiErrorWarningLine className="h-4 w-4 text-status-orange-text" />
            {stats.pendingApprovals} Pending Approvals
          </Button>
        )}
      </div>

      {/* Jet-Black Hero Outstanding Card */}
      <div className="rounded-2xl bg-text-primary p-4 text-background-primary-default shadow-xs sm:rounded-3xl sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[12px] text-background-primary-default/75 sm:text-[13px]">Total outstanding</p>
            <div className="mt-1 flex items-center gap-2">
              <span className="text-[28px] font-semibold leading-none tracking-[-0.02em] tabular-nums sm:text-[32px]">
                {hideBalance ? '₹ ••••••' : <Money paise={stats.totalOutstandingPaise} compact />}
              </span>
              <button
                type="button"
                onClick={() => setHideBalance((v) => !v)}
                aria-label={hideBalance ? 'Show amounts' : 'Hide amounts'}
                className="flex h-9 w-9 items-center justify-center rounded-full text-background-primary-default/75 transition-opacity hover:opacity-100 cursor-pointer"
              >
                {hideBalance ? <RiEyeLine className="h-4 w-4" /> : <RiEyeOffLine className="h-4 w-4" />}
              </button>
            </div>
            <p className="mt-1.5 text-[12px] text-background-primary-default/75 tabular-nums">
              Sales: {hideBalance ? '••••' : <Money paise={stats.totalSalesPaise} compact />} · Received:{' '}
              {hideBalance ? '••••' : <Money paise={stats.totalPaymentsReceivedPaise} compact />}
            </p>
          </div>
          <Button variant="hero" size="sm" onClick={() => navigate('/admin/payments')}>
            Ledger
          </Button>
        </div>

        <div className="mt-3.5 grid grid-cols-2 gap-2.5 sm:mt-5 sm:gap-3">
          <Button
            variant="hero"
            className="min-h-[40px] w-full whitespace-nowrap px-3 text-[13px] sm:min-h-[44px] sm:text-[14px]"
            onClick={() => navigate('/admin/payments')}
          >
            <RiWallet3Line className="h-4 w-4 shrink-0" strokeWidth={1.8} />
            Add payment
          </Button>
          <Button
            variant="hero"
            className="min-h-[40px] w-full whitespace-nowrap px-3 text-[13px] sm:min-h-[44px] sm:text-[14px]"
            onClick={() => navigate('/admin/orders')}
          >
            <RiFileList3Line className="h-4 w-4 shrink-0" strokeWidth={1.8} />
            View orders
          </Button>
        </div>
      </div>

      {/* Operational Counters */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
        <Card className="px-4 py-3" onClick={() => navigate('/admin/orders')}>
          <p className="text-[22px] font-semibold leading-none text-status-blue-text tabular-nums">
            {stats.newOrders}
          </p>
          <p className="mt-1.5 text-[12px] text-text-secondary">New orders</p>
        </Card>
        <Card className="px-4 py-3" onClick={() => navigate('/admin/orders')}>
          <p className="text-[22px] font-semibold leading-none tabular-nums">{stats.processingOrders}</p>
          <p className="mt-1.5 text-[12px] text-text-secondary">In progress</p>
        </Card>
        <Card className="px-4 py-3" onClick={() => navigate('/admin/customers')}>
          <p className="text-[22px] font-semibold leading-none tabular-nums">{stats.totalCustomers}</p>
          <p className="mt-1.5 text-[12px] text-text-secondary">Customers</p>
        </Card>
        <Card className="px-4 py-3" onClick={() => navigate('/admin/products')}>
          <p className="text-[22px] font-semibold leading-none tabular-nums">{stats.totalProducts}</p>
          <p className="mt-1.5 text-[12px] text-text-secondary">Active products</p>
        </Card>
      </div>

      <PushOptInCard />

      {/* Recent Orders */}
      <div className="space-y-2">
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
            {/* Desktop aligned table */}
            <div className="hidden overflow-hidden rounded-2xl bg-background-primary-default shadow-xs lg:block">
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
                <tbody className="divide-y divide-separator-border bg-background-secondary-default">
                  {stats.recentOrders.map((order) => (
                    <tr
                      key={order._id}
                      onClick={() => navigate('/admin/orders')}
                      className="cursor-pointer transition-colors hover:bg-background-primary-default"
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

            {/* Mobile cards */}
            <div className="space-y-2.5 lg:hidden">
              {stats.recentOrders.map((order) => (
                <Card
                  key={order._id}
                  onClick={() => navigate('/admin/orders')}
                  className={
                    order.status === 'NEW_ORDER'
                      ? 'border border-[var(--accent-fill)]/30'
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

      <div className="flex gap-2 overflow-x-auto pb-1">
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
