import { useEffect, useMemo, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useCachedQuery } from '@/hooks/use-cached-query';
import { useDashboardPanel, type DashboardPanelKind } from '@/hooks/use-dashboard-panel';
import { invalidateCache } from '@/lib/cache';
import { DesktopToolbar } from '@/components/DesktopToolbar';
import {
  RiBox3Line,
  RiSearchLine,
  RiShoppingCart2Line,
  RiAddLine,
  RiSubtractLine,
  RiDeleteBinLine,
  RiDownloadLine,
  RiErrorWarningLine,
  RiFileList3Line,
  RiLogoutBoxRLine,
  RiMoonLine,
  RiSunLine,
  RiArrowDownSLine,
  RiArrowRightSLine,
  RiComputerLine,
  RiEyeLine,
  RiEyeOffLine,
  RiLockPasswordLine,
  RiNotification3Line,
  RiUser3Line,
  RiWallet3Line,
} from '@remixicon/react';
import {
  ORDER_FILTER_STATUSES,
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  calculateRatioPercent,
  type OrderStatus,
  type PaymentStatus,
} from '@kalaa/shared';
import { apiRequest, downloadAuthorizedFile } from '../../lib/api';
import { useApp } from '../../contexts/AppContext';
import {
  Button,
  Card,
  CopyCode,
  DesktopPageHeader,
  EmptyState,
  GreetingHeader,
  Input,
  Money,
  OdometerText,
  OrderStepper,
  PageHeading,
  PageLoader,
  Sheet,
  StatusDot,
  Textarea,
  formatDateShort,
  formatTodayLong,
  getTimeGreeting,
  orderStatusTone,
} from '../../components/ui';
import {
  CollectionDonut,
  MiniSparkline,
  OdometerPercent,
  PipelineStageBar,
} from '../../components/VisualAids';
import { InstallAppBanner } from '../../components/AppInstallCard';
import { LedgerStatementSheet } from '../../components/LedgerStatementSheet';
import { PushPreferenceRow } from '../../components/PushCard';
import { SessionsCard, type SessionRow } from '../../components/SessionsCard';
import { CustomerOrderDetailPage } from './CustomerOrderDetailPage';
import { DesktopAnalyticsChart } from '../../components/DesktopAnalyticsChart';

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

interface CustomerHomeData {
  outstandingPaise: number;
  totalPaidPaise: number;
  totalBilledPaise: number;
  totalOrders: number;
  pendingOrders: number;
  completedOrders: number;
  recentOrders: OrderRow[];
}

export function CustomerHomePage() {
  const { user, liveTick, toast } = useApp();
  const navigate = useNavigate();
  const { panel, orderId, from, openPanel, closePanel } = useDashboardPanel();
  const [hideBalance, setHideBalance] = useState(false);

  const { data, loading, error, refetch } = useCachedQuery<CustomerHomeData>(
    'customer:home',
    () => apiRequest<CustomerHomeData>('/api/v1/finance/customer/summary'),
    {
      refreshToken: liveTick,
      onError: (err) => toast(err.message, 'error'),
    },
  );

  const onActivatePanel =
    (nextPanel: DashboardPanelKind, opts?: { orderId?: string }) =>
    (e: KeyboardEvent<HTMLElement>) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openPanel(nextPanel, opts);
      }
    };

  if (loading && !data) return <PageLoader />;
  if (!data) {
    return (
      <EmptyState
        icon={<RiWallet3Line className="h-6 w-6" />}
        title="Could not load account summary"
        description={error?.message || 'Check your connection and try again.'}
        action={<Button onClick={() => void refetch()}>Retry</Button>}
      />
    );
  }

  const activeOrder = data.recentOrders.find(
    (o) => o.status !== 'DELIVERED' && o.status !== 'CANCELLED',
  );
  const paidPct = calculateRatioPercent(data.totalPaidPaise, data.totalBilledPaise);
  const greeting = getTimeGreeting();
  const displayName = user?.name?.trim() || user?.companyName?.trim() || 'Partner';
  const firstName = displayName.split(/\s+/)[0] || 'Partner';
  const dateCompanyLine =
    user?.companyName && user.companyName.trim() !== displayName
      ? `${formatTodayLong()} · ${user.companyName.trim()}`
      : formatTodayLong();
  const sparkValues = data.recentOrders.map((o) => o.totalPaise);
  const pipelineSegments = [
    { label: 'Active', count: data.pendingOrders, colorClass: 'bg-[#2563eb] dark:bg-[#60a5fa]' },
    { label: 'Delivered', count: data.completedOrders, colorClass: 'bg-[#16a34a] dark:bg-[#4ade80]' },
  ];

  return (
    <div className="stagger-page space-y-4 lg:space-y-6">
      <GreetingHeader
        greeting={greeting}
        name={firstName}
        subtitle={dateCompanyLine}
        actions={
          <>
            <Button variant="secondary" onClick={() => openPanel('payments')}>
              View Ledger
            </Button>
            <Button onClick={() => openPanel('products')}>
              <RiAddLine className="h-4 w-4" /> New Order
            </Button>
          </>
        }
      />

      {/* MOBILE CUSTOMER HOME */}
      <div className="stagger-page space-y-3.5 lg:hidden">
        <InstallAppBanner compact />

        {/* Hero Outstanding Balance Card */}
        <div className="fintech-black-card rounded-2xl p-4 shadow-md sm:p-5">
          <p className="text-[11px] font-semibold tracking-wider uppercase text-white/65">
            Outstanding Balance
          </p>
          <div className="mt-1.5 flex items-center justify-between gap-2">
            <span className="font-display text-[32px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-white">
              {hideBalance ? '₹ ••••••' : <Money paise={Math.max(0, data.outstandingPaise)} compact animate />}
            </span>
            <button
              type="button"
              onClick={() => setHideBalance((v) => !v)}
              aria-label={hideBalance ? 'Show balance' : 'Hide balance'}
              className="flex h-8 w-8 items-center justify-center rounded-full text-white/70 transition-opacity hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 cursor-pointer"
            >
              {hideBalance ? <RiEyeLine className="h-4 w-4" /> : <RiEyeOffLine className="h-4 w-4" />}
            </button>
          </div>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
            <div
              className="anim-sweep h-full rounded-full bg-[#4ade80] transition-[width] duration-700"
              style={{ width: `${paidPct}%` }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between text-[11.5px] text-white/70 tabular-nums">
            <span>{paidPct}% paid</span>
            <span>
              {hideBalance ? '••••' : <Money paise={data.totalPaidPaise} compact />} of{' '}
              {hideBalance ? '••••' : <Money paise={data.totalBilledPaise} compact />}
            </span>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <Button
              variant="hero"
              onClick={() => openPanel('products')}
              className="w-full text-[12.5px]"
            >
              <RiAddLine className="h-4 w-4 shrink-0" />
              New Order
            </Button>
            <button
              type="button"
              onClick={() => openPanel('payments')}
              className="flex h-9 w-full items-center justify-center gap-1.5 rounded-[10px] bg-white/15 px-3 text-[12.5px] font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 cursor-pointer"
            >
              <RiWallet3Line className="h-4 w-4 shrink-0" />
              View Ledger
            </button>
          </div>
        </div>

        {/* Visual 2-Up Metric Strip */}
        <div className="grid grid-cols-2 items-stretch gap-2.5">
          <button
            type="button"
            onClick={() => openPanel('payments')}
            className="flex h-full flex-col justify-between rounded-2xl border border-border-default bg-[var(--fintech-surface)] p-3.5 text-left shadow-[var(--fintech-card-shadow)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring cursor-pointer"
          >
            <div className="flex w-full items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11.5px] font-medium text-text-secondary">Paid Ratio</p>
                <p className="font-display mt-1 text-[22px] font-semibold leading-none text-text-primary tabular-nums">
                  <OdometerPercent value={paidPct} />
                </p>
              </div>
              <CollectionDonut percent={paidPct} size={40} />
            </div>
            <p className="mt-3 text-[11px] text-text-tertiary tabular-nums">
              {hideBalance ? '••••' : <Money paise={data.totalPaidPaise} compact />} settled
            </p>
          </button>

          <button
            type="button"
            onClick={() => openPanel('orders')}
            className="flex h-full flex-col justify-between rounded-2xl border border-border-default bg-[var(--fintech-surface)] p-3.5 text-left shadow-[var(--fintech-card-shadow)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring cursor-pointer"
          >
            <div className="flex w-full items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11.5px] font-medium text-text-secondary">Total Orders</p>
                <p className="font-display mt-1 text-[22px] font-semibold leading-none text-text-primary tabular-nums">
                  <OdometerText value={String(data.totalOrders)} />
                </p>
              </div>
              <MiniSparkline values={sparkValues} width={48} height={20} />
            </div>
            <p className="mt-3 text-[11px] text-text-tertiary">
              {data.pendingOrders} active · {data.completedOrders} delivered
            </p>
          </button>
        </div>

        {/* Current Active Shipment */}
        {activeOrder && (
          <Card onClick={() => openPanel('order', { orderId: activeOrder._id })} className="space-y-3 p-3.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[10.5px] font-semibold uppercase tracking-wider text-text-tertiary">
                  Current Shipment
                </p>
                <p className="doc-code mt-0.5 text-[14px] font-bold text-text-primary">
                  {activeOrder.orderNumber}
                </p>
              </div>
              <StatusDot tone={orderStatusTone(activeOrder.status)} className="text-[11.5px]">
                {ORDER_STATUS_LABELS[activeOrder.status]}
              </StatusDot>
            </div>
            <OrderStepper status={activeOrder.status} />
          </Card>
        )}

        {/* Mobile Recent Orders */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between px-0.5">
            <h2 className="text-[15px] font-semibold text-text-primary">Recent Orders</h2>
            <button
              type="button"
              onClick={() => openPanel('orders')}
              className="rounded text-caption-1-semibold text-text-secondary hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring cursor-pointer"
            >
              All Orders
            </button>
          </div>
          {data.recentOrders.length === 0 ? (
            <EmptyState
              icon={<RiBox3Line className="h-6 w-6" />}
              title="No orders yet"
              description="Browse the product catalogue to place your first wholesale order."
              action={<Button onClick={() => openPanel('products')}>Browse Products</Button>}
            />
          ) : (
            <div className="stagger-grid space-y-2">
              {data.recentOrders.map((order) => (
                <Card
                  key={order._id}
                  onClick={() => openPanel('order', { orderId: order._id })}
                  className="p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="doc-code text-[13.5px] font-semibold text-text-primary">
                        {order.orderNumber}
                      </p>
                      <p className="mt-0.5 text-[11.5px] text-text-secondary tabular-nums">
                        {new Date(order.createdAt).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-[13.5px] font-bold text-text-primary tabular-nums">
                        <Money paise={order.totalPaise} />
                      </p>
                      <div className="mt-0.5 flex justify-end">
                        <StatusDot tone={orderStatusTone(order.status)} className="text-[11px] text-text-secondary">
                          {ORDER_STATUS_LABELS[order.status] ?? order.status}
                        </StatusDot>
                      </div>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* DESKTOP FULL-WIDTH PORTAL */}
      <div className="hidden space-y-5 lg:block">
        <InstallAppBanner compact />

        {/* Row 1: 4-Column Visual KPI Strip */}
        <section className="stagger-grid grid grid-cols-2 gap-4 xl:grid-cols-4">
          <div className="fintech-black-card flex flex-col justify-between rounded-2xl p-5 shadow-md">
            <div className="flex items-center justify-between text-[12px] font-medium text-white/70">
              <span>Outstanding Balance</span>
              <button
                type="button"
                onClick={() => setHideBalance((v) => !v)}
                aria-label={hideBalance ? 'Show balance' : 'Hide balance'}
                className="flex h-6 w-6 items-center justify-center rounded-full text-white/75 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                {hideBalance ? <RiEyeLine className="h-3.5 w-3.5" /> : <RiEyeOffLine className="h-3.5 w-3.5" />}
              </button>
            </div>
            <div className="font-display mt-2.5 text-[28px] font-semibold leading-none tracking-[-0.025em] text-white tabular-nums">
              {hideBalance ? '₹ ••••••' : <Money paise={Math.max(0, data.outstandingPaise)} compact animate />}
            </div>
            <div>
              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                <div
                  className="anim-sweep h-full rounded-full bg-[#4ade80] transition-[width] duration-700"
                  style={{ width: `${paidPct}%` }}
                />
              </div>
              <div className="mt-2.5 flex items-center justify-between text-[12px] text-white/65">
                <span>Account statement</span>
                <span className="tabular-nums">{paidPct}% paid</span>
              </div>
            </div>
          </div>

          <div
            onClick={() => openPanel('orders')}
            onKeyDown={onActivatePanel('orders')}
            role="button"
            tabIndex={0}
            className="flex cursor-pointer flex-col justify-between rounded-2xl border border-border-default bg-[var(--fintech-surface)] p-5 shadow-[var(--fintech-card-shadow)] transition-all duration-150 hover:-translate-y-0.5 hover:border-border-strong"
          >
            <div className="flex items-center justify-between text-[12px] font-medium text-text-secondary">
              <span>Total Purchases</span>
              <MiniSparkline values={sparkValues} />
            </div>
            <div className="font-display mt-2.5 text-[28px] font-semibold leading-none tracking-[-0.025em] text-text-primary tabular-nums">
              {hideBalance ? '₹ ••••••' : <Money paise={data.totalBilledPaise} compact animate />}
            </div>
            <div className="mt-3 flex items-center justify-between text-[12px] text-text-tertiary">
              <span>{data.totalOrders} total orders</span>
              <span className="font-semibold text-status-lime-text">{data.completedOrders} completed</span>
            </div>
          </div>

          <div
            onClick={() => openPanel('payments')}
            onKeyDown={onActivatePanel('payments')}
            role="button"
            tabIndex={0}
            className="flex cursor-pointer flex-col justify-between rounded-2xl border border-border-default bg-[var(--fintech-surface)] p-5 shadow-[var(--fintech-card-shadow)] transition-all duration-150 hover:-translate-y-0.5 hover:border-border-strong"
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[12px] font-medium text-text-secondary">Paid Ratio</p>
                <div className="font-display mt-2.5 text-[28px] font-semibold leading-none tracking-[-0.025em] text-text-primary tabular-nums">
                  <OdometerPercent value={paidPct} />
                </div>
              </div>
              <CollectionDonut percent={paidPct} size={50} />
            </div>
            <div className="mt-3 flex items-center justify-between text-[12px] text-text-tertiary">
              <span>
                {hideBalance ? '₹ ••••' : <Money paise={data.totalPaidPaise} compact />} settled
              </span>
              <span className="font-semibold text-status-lime-text">Synced</span>
            </div>
          </div>

          <div
            onClick={() => openPanel('orders')}
            onKeyDown={onActivatePanel('orders')}
            role="button"
            tabIndex={0}
            className="flex cursor-pointer flex-col justify-between rounded-2xl border border-border-default bg-[var(--fintech-surface)] p-5 shadow-[var(--fintech-card-shadow)] transition-all duration-150 hover:-translate-y-0.5 hover:border-border-strong"
          >
            <div className="flex items-center justify-between text-[12px] font-medium text-text-secondary">
              <span>Active Shipments</span>
              <span className="text-[11px] text-text-tertiary">{data.totalOrders} orders</span>
            </div>
            <div className="font-display mt-2.5 text-[28px] font-semibold leading-none tracking-[-0.025em] text-text-primary tabular-nums">
              <OdometerText value={`${data.pendingOrders} Active`} />
            </div>
            <div>
              <PipelineStageBar segments={pipelineSegments} className="mt-3" />
              <div className="mt-2.5 flex items-center justify-between text-[12px] text-text-tertiary">
                <span>{data.completedOrders} delivered</span>
                <span className="font-semibold text-text-primary">Track live</span>
              </div>
            </div>
          </div>
        </section>

        {/* Row 2: 8-Col Purchase Trend + 4-Col Current Delivery Tracking */}
        <section className="grid grid-cols-1 items-stretch gap-4 xl:grid-cols-12">
          <div className="xl:col-span-8">
            <DesktopAnalyticsChart
              orders={data.recentOrders}
              title="Order History & Spend"
              subtitle="Recent wholesale order totals"
            />
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-border-default bg-[var(--fintech-surface)] p-5 shadow-[var(--fintech-card-shadow)] xl:col-span-4">
            {activeOrder ? (
              <>
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[12px] font-medium text-text-secondary">
                        Current Delivery Tracking
                      </p>
                      <div className="mt-1">
                        <CopyCode code={activeOrder.orderNumber} />
                      </div>
                    </div>
                    <StatusDot tone={orderStatusTone(activeOrder.status)} className="text-[12px]">
                      {ORDER_STATUS_LABELS[activeOrder.status]}
                    </StatusDot>
                  </div>
                  <div className="flex items-center justify-between rounded-xl bg-[var(--fintech-surface-soft)] px-3.5 py-2.5 text-[13px]">
                    <span className="text-text-secondary">Order total</span>
                    <span className="font-semibold text-text-primary">
                      <Money paise={activeOrder.totalPaise} />
                    </span>
                  </div>
                  <OrderStepper status={activeOrder.status} />
                </div>
                <Button
                  className="mt-4 w-full"
                  onClick={() => openPanel('order', { orderId: activeOrder._id })}
                >
                  Track Full Details
                </Button>
              </>
            ) : (
              <div className="flex h-full flex-col justify-between">
                <div>
                  <h3 className="text-[15px] font-semibold text-text-primary">
                    Quick Catalogue Search
                  </h3>
                  <p className="mt-1 text-[12.5px] text-text-secondary">
                    No active shipments in transit. Browse wholesale items to place a new order.
                  </p>
                </div>
                <div className="mt-4 space-y-3">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[12px] font-semibold">
                      <span>Paid Balance Ratio</span>
                      <span className="tabular-nums">{paidPct}%</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--fintech-surface-soft)]">
                      <div
                        className="h-full rounded-full bg-text-primary transition-[width] duration-500"
                        style={{ width: `${paidPct}%` }}
                      />
                    </div>
                  </div>
                  <Button className="w-full" onClick={() => openPanel('products')}>
                    Browse Products
                  </Button>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Row 3: Full-Width Recent Orders Table */}
        <section className="overflow-hidden rounded-2xl border border-border-default bg-[var(--fintech-surface)] shadow-[var(--fintech-card-shadow)]">
          <div className="flex items-center justify-between border-b border-border-default px-5 py-3.5">
            <div>
              <h2 className="text-[15px] font-semibold text-text-primary">Recent Orders</h2>
              <p className="text-[12px] text-text-secondary">
                Click any order to view item breakdown, delivery timeline, and invoice PDF
              </p>
            </div>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => openPanel('orders')}
            >
              All orders <RiArrowRightSLine className="h-3.5 w-3.5" />
            </Button>
          </div>

          {data.recentOrders.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<RiBox3Line className="h-6 w-6" />}
                title="No orders yet"
                description="Browse the wholesale catalogue to place your first order."
                action={<Button onClick={() => openPanel('products')}>Browse Products</Button>}
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13.5px]">
              <thead className="border-b border-border-default bg-[var(--fintech-surface-soft)] text-[11.5px] font-semibold text-text-tertiary">
                <tr>
                  <th className="px-5 py-3">Order ID</th>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Payment</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Total Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-separator-border">
                {data.recentOrders.map((order) => (
                  <tr
                    key={order._id}
                    onClick={() => openPanel('order', { orderId: order._id })}
                    className="cursor-pointer transition-colors hover:bg-[var(--fintech-surface-soft)]/70"
                  >
                    <td className="doc-code px-5 py-3.5 font-semibold text-text-primary">
                      {order.orderNumber}
                    </td>
                    <td className="px-5 py-3.5 text-text-secondary tabular-nums">
                      {new Date(order.createdAt).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusDot tone={orderStatusTone(order.paymentStatus)} className="text-[12px]">
                        {PAYMENT_STATUS_LABELS[order.paymentStatus] ?? order.paymentStatus}
                      </StatusDot>
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusDot tone={orderStatusTone(order.status)} className="text-[12px]">
                        {ORDER_STATUS_LABELS[order.status] ?? order.status}
                      </StatusDot>
                    </td>
                    <td className="px-5 py-3.5 text-right font-semibold tabular-nums">
                      <Money paise={order.totalPaise} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          )}
        </section>
      </div>

      {/* Right-Side Slide-In Panel for Customer Dashboard Subpages */}
      <Sheet
        open={Boolean(panel)}
        onClose={closePanel}
        size="xl"
        title={
          panel === 'orders'
            ? 'My Orders'
            : panel === 'order'
              ? 'Order Details'
              : panel === 'payments'
                ? 'Ledger & Invoices'
                : 'Wholesale Catalogue'
        }
        subtitle="Dashboard slide-in view"
        onBack={panel === 'order' && from === 'orders' ? () => openPanel('orders') : undefined}
        headerActions={
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              const target =
                panel === 'order' && orderId
                  ? `/customer/orders/${orderId}`
                  : panel === 'payments'
                    ? '/customer/payments'
                    : panel === 'products'
                      ? '/customer/products'
                      : '/customer/orders';
              closePanel();
              navigate(target);
            }}
          >
            Full Page
          </Button>
        }
      >
        {panel === 'orders' && (
          <CustomerOrdersPage
            onSelectOrder={(selectedId) =>
              openPanel('order', { orderId: selectedId, from: 'orders' })
            }
            onBrowseProducts={() => openPanel('products')}
          />
        )}
        {panel === 'order' && orderId && (
          <CustomerOrderDetailPage
            key={orderId}
            orderId={orderId}
            onBack={() => (from === 'orders' ? openPanel('orders') : closePanel())}
          />
        )}
        {panel === 'payments' && <CustomerPaymentsPage />}
        {panel === 'products' && (
          <CustomerProductsPage
            onOrderPlaced={() => {
              void refetch();
              openPanel('orders');
            }}
          />
        )}
      </Sheet>
    </div>
  );
}

/* ─── 2. Products & Cart ──────────────────────────────────────────────────── */

export function CustomerProductsPage({
  onOrderPlaced,
}: {
  onOrderPlaced?: () => void;
} = {}) {
  const { cart, addToCart, updateCartQty, removeFromCart, clearCart, cartTotalPaise, liveTick, toast } =
    useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const [q, setQ] = useState(() => searchParams.get('q') ?? '');
  const [categoryId, setCategoryId] = useState('');
  const [sort, setSort] = useState('name_asc');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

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

  const queryParams = new URLSearchParams();
  if (categoryId) queryParams.set('categoryId', categoryId);
  if (q.trim()) queryParams.set('q', q.trim());
  if (sort) queryParams.set('sort', sort);
  const queryKey = `customer:products:${categoryId}:${q.trim()}:${sort}`;

  const {
    data: catalogData,
    loading,
    refetch: loadCatalog,
  } = useCachedQuery<[Category[], Product[]]>(
    queryKey,
    () =>
      Promise.all([
        apiRequest<Category[]>('/api/v1/catalog/categories'),
        apiRequest<Product[]>(`/api/v1/catalog/products?${queryParams.toString()}`),
      ]),
    {
      refreshToken: liveTick,
      debounceMs: q.trim() ? 160 : 0,
      onError: (err) => toast(err.message, 'error'),
    },
  );
  const categories = catalogData?.[0] ?? [];
  const products = catalogData?.[1] ?? [];
  const availableCount = products.filter((p) => p.isAvailable).length;
  const unavailableCount = products.length - availableCount;
  const availabilityPct = calculateRatioPercent(availableCount, products.length);
  const cartUnits = cart.reduce((sum, item) => sum + item.quantity, 0);
  const activeCategoryName = categoryId
    ? categories.find((c) => c._id === categoryId)?.name ?? 'Filtered'
    : 'All Categories';
  const productSegments = [
    { label: 'Available', count: availableCount, colorClass: 'bg-[#16a34a] dark:bg-[#4ade80]' },
    { label: 'Unavailable', count: unavailableCount, colorClass: 'bg-[#dc2626] dark:bg-[#f87171]' },
  ];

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
      invalidateCache('customer:orders:');
      invalidateCache('customer:home');
      toast('Order placed', 'success');
      if (onOrderPlaced) onOrderPlaced();
      else navigate('/customer/orders');
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="stagger-page space-y-4 lg:space-y-5">
      <DesktopPageHeader
        icon={<RiBox3Line className="h-5 w-5" />}
        title="Wholesale Catalogue"
        countLabel={`${products.length} product${products.length === 1 ? '' : 's'}`}
        actions={
          <>
            <div className="flex h-9 items-center rounded-[10px] border border-border-default bg-[var(--fintech-surface)] p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`h-full rounded-[8px] px-3 text-caption-1-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring cursor-pointer ${
                  viewMode === 'grid'
                    ? 'bg-[#111317] text-white shadow-2xs dark:bg-white dark:text-[#111317]'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                Grid
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`h-full rounded-[8px] px-3 text-caption-1-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring cursor-pointer ${
                  viewMode === 'table'
                    ? 'bg-[#111317] text-white shadow-2xs dark:bg-white dark:text-[#111317]'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                Table
              </button>
            </div>
            <Button
              variant={cart.length > 0 ? 'primary' : 'secondary'}
              onClick={() => setCartOpen(true)}
            >
              <RiShoppingCart2Line className="h-4 w-4" /> View Cart ({cart.length})
            </Button>
          </>
        }
      />

      <div className="flex items-center justify-between gap-2 px-0.5 lg:hidden">
        <PageHeading className="min-w-0 truncate">
          Catalogue <span className="text-text-tertiary">({products.length})</span>
        </PageHeading>
        {cart.length > 0 && (
          <Button size="sm" onClick={() => setCartOpen(true)}>
            <RiShoppingCart2Line className="h-3.5 w-3.5" /> Cart ({cart.length})
          </Button>
        )}
      </div>

      {/* Mobile Compact 3-Up Catalogue Strip */}
      <div className="grid grid-cols-3 gap-2 lg:hidden">
        <div className="rounded-2xl border border-border-default bg-[var(--fintech-surface)] px-3 py-2.5">
          <p className="text-[11px] font-medium text-text-secondary">Available</p>
          <p className="font-display mt-0.5 text-[16px] font-semibold text-text-primary tabular-nums">
            {availableCount}
          </p>
        </div>
        <div className="rounded-2xl border border-border-default bg-[var(--fintech-surface)] px-3 py-2.5">
          <p className="text-[11px] font-medium text-text-secondary">Categories</p>
          <p className="font-display mt-0.5 text-[16px] font-semibold text-text-primary tabular-nums">
            {categories.length}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCartOpen(true)}
          className="rounded-2xl border border-border-default bg-[var(--fintech-surface)] px-3 py-2.5 text-left transition-colors active:bg-[var(--fintech-surface-soft)] cursor-pointer"
        >
          <p className="text-[11px] font-medium text-text-secondary">Cart ({cart.length})</p>
          <p className="font-display mt-0.5 text-[16px] font-semibold text-text-primary tabular-nums">
            <Money paise={cartTotalPaise} compact />
          </p>
        </button>
      </div>

      {/* Desktop 4-Column Dashboard-Matched KPI Row */}
      <section className="stagger-grid hidden grid-cols-2 gap-4 xl:grid-cols-4 lg:grid">
        <div className="fintech-black-card flex flex-col justify-between rounded-2xl p-5 shadow-md">
          <div className="flex items-center justify-between text-[12px] font-medium text-white/70">
            <span>Wholesale Catalogue</span>
            <span className="tabular-nums">{categories.length} categories</span>
          </div>
          <div className="font-display mt-2.5 text-[28px] font-semibold leading-none tracking-[-0.025em] text-white tabular-nums">
            <OdometerText value={`${products.length} SKUs`} />
          </div>
          <div>
            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
              <div
                className="anim-sweep h-full rounded-full bg-[#4ade80] transition-[width] duration-700"
                style={{ width: `${availabilityPct}%` }}
              />
            </div>
            <div className="mt-2.5 flex items-center justify-between text-[12px] text-white/65">
              <span>{activeCategoryName}</span>
              <span className="tabular-nums">{availabilityPct}% available</span>
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-border-default bg-[var(--fintech-surface)] p-5 shadow-[var(--fintech-card-shadow)]">
          <div className="flex items-center justify-between text-[12px] font-medium text-text-secondary">
            <span>Availability</span>
            <StatusDot tone={unavailableCount > 0 ? 'orange' : 'green'} className="text-[11.5px]">
              {unavailableCount > 0 ? `${unavailableCount} Out` : 'All Ready'}
            </StatusDot>
          </div>
          <div className="font-display mt-2.5 text-[28px] font-semibold leading-none tracking-[-0.025em] text-text-primary tabular-nums">
            <OdometerText value={`${availableCount} Ready`} />
          </div>
          <div>
            <PipelineStageBar segments={productSegments} className="mt-3" />
            <div className="mt-2.5 flex items-center justify-between text-[12px] text-text-tertiary">
              <span>{unavailableCount} out of stock</span>
              <span className="font-semibold text-text-primary">Wholesale B2B</span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setCartOpen(true)}
          className="flex flex-col justify-between rounded-2xl border border-border-default bg-[var(--fintech-surface)] p-5 text-left shadow-[var(--fintech-card-shadow)] transition-colors hover:border-border-strong cursor-pointer"
        >
          <div className="flex items-center justify-between text-[12px] font-medium text-text-secondary">
            <span>Active Order Cart</span>
            <span className="tabular-nums text-[11px] font-semibold text-text-primary">
              {cart.length} {cart.length === 1 ? 'item' : 'items'}
            </span>
          </div>
          <div className="font-display mt-2.5 text-[28px] font-semibold leading-none tracking-[-0.025em] text-text-primary tabular-nums">
            <Money paise={cartTotalPaise} compact animate />
          </div>
          <div className="mt-3 flex items-center justify-between text-[12px] text-text-tertiary">
            <span className="tabular-nums">{cartUnits} total units</span>
            <span className="font-semibold text-text-primary">Review cart →</span>
          </div>
        </button>

        <div className="flex flex-col justify-between rounded-2xl border border-border-default bg-[var(--fintech-surface)] p-5 shadow-[var(--fintech-card-shadow)]">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[12px] font-medium text-text-secondary">Stock Ready</p>
              <p className="font-display mt-2 text-[28px] font-semibold leading-none tracking-[-0.025em] text-text-primary tabular-nums">
                <OdometerPercent value={availabilityPct} />
              </p>
            </div>
            <CollectionDonut percent={availabilityPct} size={46} />
          </div>
          <div className="mt-3 flex items-center justify-between text-[12px] text-text-tertiary">
            <span className="tabular-nums">{availableCount} in stock</span>
            <span className="font-semibold text-text-primary">Live prices</span>
          </div>
        </div>
      </section>

      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <RiSearchLine className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search products or SKU"
            className="h-10 w-full rounded-[10px] border border-border-default bg-[var(--fintech-surface)] pl-9 pr-3.5 text-body-2-regular text-text-primary placeholder:text-text-placeholder outline-none focus:border-border-focus lg:h-9"
          />
        </div>
        <div className="relative shrink-0">
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            aria-label="Sort products"
            className="h-10 appearance-none rounded-[10px] border border-border-default bg-[var(--fintech-surface)] pl-3 pr-8 text-body-2-medium text-text-primary outline-none transition-colors focus:border-border-focus lg:h-9 cursor-pointer"
          >
            <option value="name_asc">A–Z</option>
            <option value="price_asc">Price ↑</option>
            <option value="price_desc">Price ↓</option>
          </select>
          <RiArrowDownSLine
            className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary"
            aria-hidden="true"
          />
        </div>
      </div>

      {/* Category Pills */}
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
        <button
          type="button"
          onClick={() => setCategoryId('')}
          className={`inline-flex h-8 shrink-0 items-center rounded-full px-3.5 text-caption-1-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring cursor-pointer ${
            categoryId === ''
              ? 'fintech-black-card text-white shadow-xs'
              : 'border border-border-default bg-[var(--fintech-surface)] text-text-secondary hover:border-border-strong hover:text-text-primary'
          }`}
        >
          All
        </button>
        {categories.map((c) => (
          <button
            key={c._id}
            type="button"
            onClick={() => setCategoryId(c._id)}
            className={`inline-flex h-8 shrink-0 items-center rounded-full px-3.5 text-caption-1-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring cursor-pointer ${
              categoryId === c._id
                ? 'fintech-black-card text-white shadow-xs'
                : 'border border-border-default bg-[var(--fintech-surface)] text-text-secondary hover:border-border-strong hover:text-text-primary'
            }`}
          >
            {c.name}
          </button>
        ))}
      </div>

      {loading && products.length === 0 ? (
        <PageLoader />
      ) : products.length === 0 ? (
        <EmptyState
          icon={<RiBox3Line className="h-6 w-6" />}
          title="No products found"
          description="Try a different search term or category."
        />
      ) : (
        <>
          {/* Mobile Compact 2-Line Divided Catalogue List */}
          <div
            className={`divide-y divide-separator-border overflow-hidden rounded-2xl border border-border-default bg-[var(--fintech-surface)] shadow-[var(--fintech-card-shadow)] lg:hidden ${
              cart.length > 0 ? 'mb-20' : ''
            }`}
          >
            {products.map((p) => {
              const displayPrice = p.wholesalePricePaise || p.sellingPricePaise;
              const showMrp = p.sellingPricePaise > displayPrice;
              const activeVariants = p.variants.filter((v) => v.isActive).length;
              return (
                <div
                  key={p._id}
                  role="button"
                  tabIndex={0}
                  onClick={() => openProduct(p)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      openProduct(p);
                    }
                  }}
                  className="flex items-center gap-2.5 px-3 py-2.5 text-left transition-colors active:bg-[var(--fintech-surface-soft)] cursor-pointer"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border-default bg-[var(--fintech-surface-soft)]">
                    {p.images[0]?.url ? (
                      <img src={p.images[0].url} alt={p.name} className="h-full w-full object-cover" />
                    ) : (
                      <RiBox3Line className="h-4.5 w-4.5 text-text-tertiary" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-[13.5px] font-semibold leading-tight text-text-primary">
                        {p.name}
                      </p>
                      <span className="inline-flex shrink-0 items-center gap-1.5 text-[11px] font-medium text-text-secondary">
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            p.isAvailable ? 'bg-[#16a34a] dark:bg-[#4ade80]' : 'bg-[#dc2626] dark:bg-[#f87171]'
                          }`}
                        />
                        {p.isAvailable ? 'Available' : 'Out'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-baseline gap-1.5 tabular-nums">
                        <span className="text-[13.5px] font-semibold text-text-primary">
                          <Money paise={displayPrice} />
                          <span className="text-[11px] font-normal text-text-secondary">
                            /{p.unit}
                          </span>
                        </span>
                        {showMrp && (
                          <span className="text-[11px] text-text-tertiary line-through">
                            <Money paise={p.sellingPricePaise} />
                          </span>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <span className="text-[11px] text-text-tertiary tabular-nums">
                          MOQ {p.minOrderQty}
                        </span>
                        {!p.isAvailable ? (
                          <span className="inline-flex h-6 items-center rounded-[7px] border border-border-default px-2 text-[11px] font-medium text-text-tertiary">
                            Out
                          </span>
                        ) : activeVariants > 0 ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openProduct(p);
                            }}
                            className="inline-flex h-7 items-center rounded-[7px] border border-border-default bg-[var(--fintech-surface-soft)] px-2.5 text-[11.5px] font-semibold text-text-primary cursor-pointer"
                          >
                            Select
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              addToCart({
                                key: `${p._id}:base`,
                                productId: p._id,
                                name: p.name,
                                unit: p.unit,
                                unitPricePaise: displayPrice,
                                minOrderQty: p.minOrderQty,
                                quantity: p.minOrderQty,
                                imageUrl: p.images[0]?.url,
                              });
                            }}
                            className="inline-flex h-7 items-center rounded-[7px] bg-[#111317] px-2.5 text-[11.5px] font-semibold text-white dark:bg-white dark:text-[#111317] cursor-pointer"
                          >
                            + Add
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Product Catalogue: Grid or Dashboard Table */}
          {viewMode === 'table' ? (
            <section
              className={`hidden overflow-hidden rounded-2xl border border-border-default bg-[var(--fintech-surface)] shadow-[var(--fintech-card-shadow)] lg:block ${
                cart.length > 0 ? 'lg:mb-20' : ''
              }`}
            >
              <div className="flex items-center justify-between border-b border-border-default px-5 py-3.5">
                <div className="flex items-center gap-2">
                  <h2 className="text-[15px] font-semibold text-text-primary">SKU Directory</h2>
                  <span className="text-[12px] text-text-tertiary tabular-nums">
                    {products.length} product{products.length === 1 ? '' : 's'}
                  </span>
                </div>
                <span className="text-[11.5px] text-text-secondary">
                  Click any row for variants &amp; wholesale specifications
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13.5px]">
                  <thead className="border-b border-border-default bg-[var(--fintech-surface-soft)] text-[11.5px] font-semibold text-text-tertiary">
                    <tr>
                      <th className="px-5 py-3">Product</th>
                      <th className="px-5 py-3">Wholesale Price</th>
                      <th className="px-5 py-3">MOQ</th>
                      <th className="px-5 py-3">Variants</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3 text-right">Order Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-separator-border">
                    {products.map((p) => {
                      const displayPrice = p.wholesalePricePaise || p.sellingPricePaise;
                      const showMrp = p.sellingPricePaise > displayPrice;
                      const activeVariants = p.variants.filter((v) => v.isActive).length;
                      return (
                        <tr
                          key={p._id}
                          onClick={() => openProduct(p)}
                          className="cursor-pointer transition-colors duration-150 hover:bg-[var(--fintech-surface-soft)]/70"
                        >
                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-3">
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border-default bg-[var(--fintech-surface-soft)]">
                                {p.images[0]?.url ? (
                                  <img
                                    src={p.images[0].url}
                                    alt={p.name}
                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  <RiBox3Line className="h-4.5 w-4.5 text-text-tertiary" />
                                )}
                              </div>
                              <div className="min-w-0">
                                <p className="truncate font-semibold text-text-primary">{p.name}</p>
                                <p className="text-[11.5px] text-text-secondary">Unit: {p.unit}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-5 py-3.5 tabular-nums whitespace-nowrap">
                            <span className="font-semibold text-text-primary">
                              <Money paise={displayPrice} />
                              <span className="text-[11px] font-normal text-text-secondary">/{p.unit}</span>
                            </span>
                            {showMrp && (
                              <span className="ml-2 text-[11px] text-text-tertiary line-through">
                                <Money paise={p.sellingPricePaise} />
                              </span>
                            )}
                          </td>
                          <td className="px-5 py-3.5 text-text-secondary tabular-nums whitespace-nowrap">
                            {p.minOrderQty} {p.unit}
                          </td>
                          <td className="px-5 py-3.5 text-text-secondary whitespace-nowrap">
                            {activeVariants > 0 ? `${activeVariants} option${activeVariants === 1 ? '' : 's'}` : 'Standard'}
                          </td>
                          <td className="px-5 py-3.5 whitespace-nowrap">
                            <StatusDot tone={p.isAvailable ? 'green' : 'red'} className="text-[12px]">
                              {p.isAvailable ? 'Available' : 'Out'}
                            </StatusDot>
                          </td>
                          <td className="px-5 py-3.5 text-right whitespace-nowrap">
                            {!p.isAvailable ? (
                              <Button size="sm" variant="secondary" disabled onClick={(e) => e.stopPropagation()}>
                                Unavailable
                              </Button>
                            ) : activeVariants > 0 ? (
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openProduct(p);
                                }}
                              >
                                Select
                              </Button>
                            ) : (
                              <Button
                                size="sm"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  addToCart({
                                    key: `${p._id}:base`,
                                    productId: p._id,
                                    name: p.name,
                                    unit: p.unit,
                                    unitPricePaise: displayPrice,
                                    minOrderQty: p.minOrderQty,
                                    quantity: p.minOrderQty,
                                    imageUrl: p.images[0]?.url,
                                  });
                                }}
                              >
                                + Add
                              </Button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          ) : (
            <div
              className={`stagger-grid hidden gap-4 lg:grid lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 ${
                cart.length > 0 ? 'lg:pb-20' : ''
              }`}
            >
              {products.map((p) => {
                const displayPrice = p.wholesalePricePaise || p.sellingPricePaise;
                const showMrp = p.sellingPricePaise > displayPrice;
                const activeVariants = p.variants.filter((v) => v.isActive).length;
                return (
                  <Card
                    key={p._id}
                    onClick={() => openProduct(p)}
                    className="flex flex-col justify-between gap-3 p-4"
                  >
                    <div className="space-y-3">
                      <div className="flex h-32 w-full items-center justify-center overflow-hidden rounded-xl bg-[var(--fintech-surface-soft)]">
                        {p.images[0]?.url ? (
                          <img src={p.images[0].url} alt={p.name} className="h-full w-full object-cover" />
                        ) : (
                          <RiBox3Line className="h-7 w-7 text-text-tertiary" />
                        )}
                      </div>
                      <div className="space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <p className="truncate text-[14.5px] font-semibold text-text-primary">{p.name}</p>
                          <span className="inline-flex shrink-0 items-center gap-1.5 text-[11px] font-medium text-text-secondary">
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                p.isAvailable ? 'bg-[#16a34a] dark:bg-[#4ade80]' : 'bg-[#dc2626] dark:bg-[#f87171]'
                              }`}
                            />
                            {p.isAvailable ? 'Available' : 'Out'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 pt-1">
                          <div className="flex min-w-0 items-baseline gap-1.5 tabular-nums">
                            <span className="text-[14.5px] font-semibold text-text-primary">
                              <Money paise={displayPrice} />
                              <span className="text-[11px] font-normal text-text-secondary">/{p.unit}</span>
                            </span>
                            {showMrp && (
                              <span className="text-[11px] text-text-tertiary line-through">
                                <Money paise={p.sellingPricePaise} />
                              </span>
                            )}
                          </div>
                          <span className="shrink-0 text-[11px] text-text-tertiary tabular-nums">
                            MOQ {p.minOrderQty}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 border-t border-separator-border pt-2.5">
                      <span className="text-[11.5px] text-text-secondary">
                        {activeVariants > 0 ? `${activeVariants} variants` : 'Direct order'}
                      </span>
                      {!p.isAvailable ? (
                        <Button size="sm" variant="secondary" disabled onClick={(e) => e.stopPropagation()}>
                          Unavailable
                        </Button>
                      ) : activeVariants > 0 ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={(e) => {
                            e.stopPropagation();
                            openProduct(p);
                          }}
                        >
                          Select
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            addToCart({
                              key: `${p._id}:base`,
                              productId: p._id,
                              name: p.name,
                              unit: p.unit,
                              unitPricePaise: displayPrice,
                              minOrderQty: p.minOrderQty,
                              quantity: p.minOrderQty,
                              imageUrl: p.images[0]?.url,
                            });
                          }}
                        >
                          + Add
                        </Button>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Floating Cart Bar (Sticky inside Dashboard panel; Portaled on standalone page so PullToRefresh transforms never trap fixed positioning) */}
      {cart.length > 0 &&
        (() => {
          const cartPill = (
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="fintech-black-card flex min-h-[54px] w-full items-center justify-between gap-2.5 rounded-2xl py-2 pl-3.5 pr-2 text-white shadow-lg transition-transform active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring cursor-pointer"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex shrink-0 items-center gap-1.5 text-[12.5px] font-medium text-white/80 sm:text-[13px]">
                  <RiShoppingCart2Line className="h-4 w-4 text-white" />
                  <span>
                    {cart.length} {cart.length === 1 ? 'item' : 'items'}
                  </span>
                </span>
                <span className="h-4 w-px shrink-0 bg-white/20" aria-hidden />
                <span className="truncate text-[15px] font-bold tabular-nums text-white sm:text-[15.5px]">
                  <Money paise={cartTotalPaise} />
                </span>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-white px-3.5 py-2 text-[13px] font-semibold text-[#111317] shadow-xs">
                <span>View Cart</span>
                <RiArrowRightSLine className="h-4 w-4" />
              </span>
            </button>
          );
          if (onOrderPlaced) {
            return <div className="sticky bottom-3 z-20 mx-auto w-full max-w-md">{cartPill}</div>;
          }
          if (typeof document === 'undefined') return null;
          return createPortal(
            <div className="fixed bottom-[calc(76px+max(12px,env(safe-area-inset-bottom)))] left-1/2 z-30 w-[calc(100%-24px)] max-w-md -translate-x-1/2 lg:bottom-6">
              {cartPill}
            </div>,
            document.body,
          );
        })()}

      {/* Product Detail Sheet */}
      <Sheet
        open={Boolean(selectedProduct)}
        onClose={() => setSelectedProduct(null)}
        title={selectedProduct?.name ?? 'Product'}
      >
        {selectedProduct &&
          (() => {
            const activeVar = selectedProduct.variants.find((v) => v._id === selectedVariantId);
            const activeMoq = activeVar?.minOrderQty ?? selectedProduct.minOrderQty ?? 1;
            const safeQty = Math.max(activeMoq, qty);
            return (
              <div className="space-y-4">
                {selectedProduct.images[0]?.url && (
                  <img
                    src={selectedProduct.images[0].url}
                    alt={selectedProduct.name}
                    className="h-48 w-full rounded-2xl object-cover"
                  />
                )}
                <p className="text-body-regular text-text-secondary">
                  {selectedProduct.description || 'Wholesale supply item from Kalaa Enterprise.'}
                </p>
                <p className="text-caption-1-regular text-text-secondary">
                  SKU: {activeVar?.sku || selectedProduct.sku} · Unit: {selectedProduct.unit} · MOQ:{' '}
                  {activeMoq}
                </p>

                {selectedProduct.variants.filter((v) => v.isActive).length > 0 && (
                  <div>
                    <p className="mb-2 text-body-2-semibold text-text-primary">Select Variant</p>
                    <div className="grid grid-cols-2 gap-2">
                      {selectedProduct.variants
                        .filter((v) => v.isActive)
                        .map((v) => (
                          <button
                            type="button"
                            key={v._id}
                            onClick={() => {
                              setSelectedVariantId(v._id);
                              setQty(v.minOrderQty || 1);
                            }}
                            className={`rounded-xl border p-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring cursor-pointer ${
                              selectedVariantId === v._id
                                ? 'fintech-black-card border-transparent text-white'
                                : 'border-border-default bg-[var(--fintech-surface)] hover:border-border-strong'
                            }`}
                          >
                            <p className="text-body-2-semibold">{v.label}</p>
                            <p
                              className={`text-caption-1-regular ${
                                selectedVariantId === v._id ? 'text-white/75' : 'text-text-secondary'
                              }`}
                            >
                              <Money paise={v.wholesalePricePaise || v.sellingPricePaise} />
                            </p>
                          </button>
                        ))}
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between rounded-xl border border-border-default bg-[var(--fintech-surface-soft)] p-3">
                  <span className="text-body-2-medium text-text-primary">
                    Quantity ({selectedProduct.unit})
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label="Decrease quantity"
                      disabled={safeQty <= activeMoq}
                      onClick={() => setQty((n) => Math.max(activeMoq, n - 1))}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-border-default bg-[var(--fintech-surface)] text-text-primary transition-opacity hover:opacity-80 disabled:opacity-40 cursor-pointer"
                    >
                      <RiSubtractLine className="h-4 w-4" />
                    </button>
                    <input
                      type="number"
                      min={activeMoq}
                      value={safeQty}
                      onChange={(e) => setQty(Math.max(activeMoq, Number(e.target.value) || activeMoq))}
                      className="h-8 w-16 rounded-lg border border-border-default bg-[var(--fintech-surface)] text-center text-body-semibold text-text-primary tabular-nums outline-none focus:border-border-focus"
                    />
                    <button
                      type="button"
                      aria-label="Increase quantity"
                      onClick={() => setQty((n) => Math.max(activeMoq, n) + 1)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-border-default bg-[var(--fintech-surface)] text-text-primary transition-opacity hover:opacity-80 cursor-pointer"
                    >
                      <RiAddLine className="h-4 w-4" />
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
            );
          })()}
      </Sheet>

      {/* Single-Screen Cart & Checkout Sheet */}
      <Sheet
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        title="Your Order Cart"
        footer={
          cart.length > 0 ? (
            <div className="flex items-center gap-2.5">
              <Button
                type="button"
                variant="secondary"
                className="flex-1"
                disabled={submitting}
                onClick={() => setCartOpen(false)}
              >
                Continue Shopping
              </Button>
              <Button
                type="button"
                className="flex-1"
                loading={submitting}
                onClick={handlePlaceOrder}
              >
                Place Order
              </Button>
            </div>
          ) : undefined
        }
      >
        {cart.length === 0 ? (
          <p className="py-8 text-center text-body-regular text-text-secondary">Your cart is empty.</p>
        ) : (
          <div className="space-y-4">
            <div className="divide-y divide-separator-border">
              {cart.map((item) => (
                <div key={item.key} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-body-semibold text-text-primary">
                      {item.name}
                      {item.variantLabel ? ` · ${item.variantLabel}` : ''}
                    </p>
                    <p className="text-caption-1-regular text-text-secondary tabular-nums">
                      <Money paise={item.unitPricePaise} /> / {item.unit}
                      {item.minOrderQty > 1 ? ` · MOQ ${item.minOrderQty}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (item.quantity <= item.minOrderQty) {
                          removeFromCart(item.key);
                        } else {
                          updateCartQty(item.key, item.quantity - 1);
                        }
                      }}
                      aria-label={`Decrease quantity of ${item.name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-border-default bg-[var(--fintech-surface-soft)] transition-colors hover:border-border-strong cursor-pointer"
                    >
                      <RiSubtractLine className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-8 text-center text-body-medium tabular-nums">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.key, item.quantity + 1)}
                      aria-label={`Increase quantity of ${item.name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-border-default bg-[var(--fintech-surface-soft)] transition-colors hover:border-border-strong cursor-pointer"
                    >
                      <RiAddLine className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeFromCart(item.key)}
                      aria-label={`Remove ${item.name} from cart`}
                      className="ml-1 rounded-lg p-1.5 text-status-rose-text transition-colors hover:bg-status-rose-background cursor-pointer"
                    >
                      <RiDeleteBinLine className="h-4 w-4" />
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

            <div className="rounded-2xl border border-border-default bg-[var(--fintech-surface-soft)] p-3.5">
              <div className="flex items-center justify-between text-body-2-regular text-text-secondary">
                <span>Items ({cart.length})</span>
                <span className="tabular-nums">{cart.reduce((acc, i) => acc + i.quantity, 0)} units</span>
              </div>
              <div className="mt-1.5 flex items-center justify-between text-headline-bold text-text-primary">
                <span>Order Total</span>
                <Money paise={cartTotalPaise} />
              </div>
              <p className="mt-1 text-caption-1-regular text-text-secondary">
                Prices are subject to final confirmation by Kalaa Enterprise.
              </p>
            </div>
          </div>
        )}
      </Sheet>
    </div>
  );
}

/* ─── 3. Customer Orders ──────────────────────────────────────────────────── */

export function CustomerOrdersPage({
  onSelectOrder,
  onBrowseProducts,
}: {
  onSelectOrder?: (id: string) => void;
  onBrowseProducts?: () => void;
} = {}) {
  const { liveTick, toast } = useApp();
  const navigate = useNavigate();
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const params = statusFilter !== 'ALL' ? `?status=${statusFilter}` : '';
  const {
    data: orders = [],
    loading,
    error: ordersError,
    refetch: load,
  } = useCachedQuery<OrderRow[]>(
    `customer:orders:${statusFilter}`,
    () => apiRequest<OrderRow[]>(`/api/v1/orders${params}`),
    {
      refreshToken: liveTick,
      onError: (err) => toast(err.message, 'error'),
    },
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredOrders = useMemo(
    () =>
      normalizedQuery
        ? orders.filter(
            (o) =>
              o.orderNumber.toLowerCase().includes(normalizedQuery) ||
              (o.customerNotes ?? '').toLowerCase().includes(normalizedQuery),
          )
        : orders,
    [orders, normalizedQuery],
  );

  const filters = ['ALL', ...ORDER_FILTER_STATUSES];

  const newOrdersCount = orders.filter((o) => o.status === 'NEW_ORDER').length;
  const inProgressCount = orders.filter((o) =>
    ['CONFIRMED', 'PROCESSING', 'DISPATCHED', 'PARTIALLY_DELIVERED'].includes(o.status),
  ).length;
  const deliveredCount = orders.filter((o) => o.status === 'DELIVERED').length;
  const deliveredPct = calculateRatioPercent(deliveredCount, orders.length);
  const totalOrderValuePaise = orders.reduce((sum, o) => sum + o.totalPaise, 0);
  const orderSpark = useMemo(() => {
    const pts = orders
      .slice(0, 8)
      .map((o) => Math.max(1, Math.round(o.totalPaise / 1000)))
      .reverse();
    return pts.length >= 2 ? pts : [Math.max(1, newOrdersCount), Math.max(1, inProgressCount), Math.max(1, deliveredCount)];
  }, [orders, newOrdersCount, inProgressCount, deliveredCount]);
  const orderSegments = [
    { label: 'New', count: newOrdersCount, colorClass: 'bg-[#3b82f6]' },
    { label: 'In Progress', count: inProgressCount, colorClass: 'bg-[#f59e0b]' },
    { label: 'Delivered', count: deliveredCount, colorClass: 'bg-[#16a34a] dark:bg-[#4ade80]' },
  ];

  const openOrder = (id: string) => {
    if (onSelectOrder) onSelectOrder(id);
    else navigate(`/customer/orders/${id}`);
  };
  const openProducts = () => {
    if (onBrowseProducts) onBrowseProducts();
    else navigate('/customer/products');
  };

  if (loading && orders.length === 0) return <PageLoader />;

  return (
    <div className="stagger-page space-y-4 lg:space-y-5">
      <DesktopPageHeader
        icon={<RiFileList3Line className="h-5 w-5" />}
        title="My Orders"
        countLabel={`${filteredOrders.length} order${filteredOrders.length === 1 ? '' : 's'}`}
        actions={
          <Button onClick={openProducts}>
            <RiAddLine className="h-4 w-4" /> New Order
          </Button>
        }
      />

      <div className="flex items-center justify-between gap-2 px-0.5 lg:hidden">
        <PageHeading>
          My Orders <span className="text-text-tertiary">({filteredOrders.length})</span>
        </PageHeading>
        <Button size="sm" onClick={openProducts}>
          <RiAddLine className="h-4 w-4" /> New Order
        </Button>
      </div>

      {/* Mobile Compact 3-Up Order Strip */}
      <div className="grid grid-cols-3 gap-2 lg:hidden">
        <div className="rounded-2xl border border-border-default bg-[var(--fintech-surface)] px-3 py-2.5">
          <p className="text-[11px] font-medium text-text-secondary">New</p>
          <p className="font-display mt-0.5 text-[16px] font-semibold text-text-primary tabular-nums">
            {newOrdersCount}
          </p>
        </div>
        <div className="rounded-2xl border border-border-default bg-[var(--fintech-surface)] px-3 py-2.5">
          <p className="text-[11px] font-medium text-text-secondary">Active</p>
          <p className="font-display mt-0.5 text-[16px] font-semibold text-text-primary tabular-nums">
            {inProgressCount}
          </p>
        </div>
        <div className="rounded-2xl border border-border-default bg-[var(--fintech-surface)] px-3 py-2.5">
          <p className="text-[11px] font-medium text-text-secondary">Delivered</p>
          <p className="font-display mt-0.5 text-[16px] font-semibold text-text-primary tabular-nums">
            {deliveredCount}
          </p>
        </div>
      </div>

      {/* Desktop 4-Column Dashboard-Matched KPI Row */}
      <section className="stagger-grid hidden grid-cols-2 gap-4 xl:grid-cols-4 lg:grid">
        <div className="fintech-black-card flex flex-col justify-between rounded-2xl p-5 shadow-md">
          <div className="flex items-center justify-between text-[12px] font-medium text-white/70">
            <span>Order Volume</span>
            <span className="tabular-nums">{orders.length} total</span>
          </div>
          <div className="font-display mt-2.5 text-[28px] font-semibold leading-none tracking-[-0.025em] text-white tabular-nums">
            <Money paise={totalOrderValuePaise} compact animate />
          </div>
          <div>
            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
              <div
                className="anim-sweep h-full rounded-full bg-[#4ade80] transition-[width] duration-700"
                style={{ width: `${deliveredPct}%` }}
              />
            </div>
            <div className="mt-2.5 flex items-center justify-between text-[12px] text-white/65">
              <span>{deliveredCount} delivered</span>
              <span className="tabular-nums">{deliveredPct}% complete</span>
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-border-default bg-[var(--fintech-surface)] p-5 shadow-[var(--fintech-card-shadow)]">
          <div className="flex items-center justify-between text-[12px] font-medium text-text-secondary">
            <span>New Orders</span>
            <MiniSparkline values={orderSpark} />
          </div>
          <div className="font-display mt-2.5 text-[28px] font-semibold leading-none tracking-[-0.025em] text-text-primary tabular-nums">
            <OdometerText value={`${newOrdersCount} New`} />
          </div>
          <div className="mt-3 flex items-center justify-between text-[12px] text-text-tertiary">
            <span>Awaiting confirmation</span>
            <span className="font-semibold text-text-primary">Click row to inspect</span>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-border-default bg-[var(--fintech-surface)] p-5 shadow-[var(--fintech-card-shadow)]">
          <div className="flex items-center justify-between text-[12px] font-medium text-text-secondary">
            <span>Active Fulfillment</span>
            <span className="text-[11px] text-text-tertiary">5-step tracker</span>
          </div>
          <div className="font-display mt-2.5 text-[28px] font-semibold leading-none tracking-[-0.025em] text-text-primary tabular-nums">
            <OdometerText value={`${inProgressCount} Active`} />
          </div>
          <div>
            <PipelineStageBar segments={orderSegments} className="mt-3" />
            <div className="mt-2.5 flex items-center justify-between text-[12px] text-text-tertiary">
              <span>Confirmed → Dispatched</span>
              <span className="font-semibold text-text-primary">{deliveredCount} delivered</span>
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-border-default bg-[var(--fintech-surface)] p-5 shadow-[var(--fintech-card-shadow)]">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[12px] font-medium text-text-secondary">Delivered Share</p>
              <p className="font-display mt-2 text-[28px] font-semibold leading-none tracking-[-0.025em] text-text-primary tabular-nums">
                <OdometerPercent value={deliveredPct} />
              </p>
            </div>
            <CollectionDonut percent={deliveredPct} size={46} />
          </div>
          <div className="mt-3 flex items-center justify-between text-[12px] text-text-tertiary">
            <span className="tabular-nums">{deliveredCount} of {orders.length}</span>
            <span className="font-semibold text-text-primary">Completed</span>
          </div>
        </div>
      </section>

      <DesktopToolbar
        filters={filters.map((f) => ({
          key: f,
          label: f === 'ALL' ? 'All' : ORDER_STATUS_LABELS[f as OrderStatus],
        }))}
        activeFilter={statusFilter}
        onFilterChange={setStatusFilter}
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search order # or note..."
        countLabel={`${filteredOrders.length} order${filteredOrders.length === 1 ? '' : 's'}`}
      />

      {ordersError && orders.length === 0 ? (
        <EmptyState
          icon={<RiErrorWarningLine className="h-6 w-6" />}
          title="Unable to load orders"
          description={ordersError.message || 'Check your connection and retry.'}
          action={<Button onClick={() => void load()}>Retry</Button>}
        />
      ) : filteredOrders.length === 0 ? (
        <EmptyState
          icon={<RiFileList3Line className="h-6 w-6" />}
          title={searchQuery.trim() || statusFilter !== 'ALL' ? 'No matching orders' : 'No orders yet'}
          description={
            searchQuery.trim() || statusFilter !== 'ALL'
              ? 'Try clearing your search or switching the status filter.'
              : 'Your order history will appear here once you place an order.'
          }
          action={
            searchQuery.trim() || statusFilter !== 'ALL' ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setSearchQuery('');
                  setStatusFilter('ALL');
                }}
              >
                Reset Filters
              </Button>
            ) : (
              <Button onClick={openProducts}>Browse Products</Button>
            )
          }
        />
      ) : (
        <>
          <div className="stagger-grid space-y-2.5 lg:hidden">
            {filteredOrders.map((o) => (
              <Card key={o._id} onClick={() => openOrder(o._id)} className="p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="doc-code truncate text-[14.5px] font-semibold tabular-nums text-text-primary">
                      {o.orderNumber}
                    </p>
                    <p className="mt-0.5 text-[12px] text-text-secondary tabular-nums">
                      {formatDateShort(o.createdAt)}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-[15px] font-bold text-text-primary tabular-nums">
                      <Money paise={o.totalPaise} />
                    </p>
                  </div>
                </div>
                {o.customerNotes && (
                  <p className="mt-2 truncate text-[12px] text-text-secondary">
                    Note: {o.customerNotes}
                  </p>
                )}
                <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-separator-border pt-2">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <StatusDot tone={orderStatusTone(o.status)} className="text-[11.5px]">
                      {ORDER_STATUS_LABELS[o.status] ?? o.status}
                    </StatusDot>
                    <StatusDot tone={orderStatusTone(o.paymentStatus)} className="text-[11.5px] text-text-secondary">
                      {PAYMENT_STATUS_LABELS[o.paymentStatus] ?? o.paymentStatus}
                    </StatusDot>
                  </div>
                  <RiArrowRightSLine className="h-4 w-4 shrink-0 text-text-secondary" />
                </div>
              </Card>
            ))}
          </div>

          <section className="hidden overflow-hidden rounded-2xl border border-border-default bg-[var(--fintech-surface)] shadow-[var(--fintech-card-shadow)] lg:block">
            <div className="flex items-center justify-between border-b border-border-default px-5 py-3.5">
              <div className="flex items-center gap-2">
                <h2 className="text-[15px] font-semibold text-text-primary">Order History</h2>
                <span className="text-[12px] text-text-tertiary tabular-nums">
                  {filteredOrders.length} shown
                </span>
              </div>
              <span className="text-[11.5px] text-text-secondary">
                Click any order to view full progress &amp; items
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13.5px]">
                <thead className="border-b border-border-default bg-[var(--fintech-surface-soft)] text-[11.5px] font-semibold text-text-tertiary">
                  <tr>
                    <th className="px-5 py-3">Order ID</th>
                    <th className="px-5 py-3">Placed On</th>
                    <th className="px-5 py-3">Order Status</th>
                    <th className="px-5 py-3">Payment</th>
                    <th className="px-5 py-3">Note</th>
                    <th className="px-5 py-3 text-right">Total Amount</th>
                    <th className="px-5 py-3 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-separator-border">
                  {filteredOrders.map((o) => (
                    <tr
                      key={o._id}
                      onClick={() => openOrder(o._id)}
                      className="cursor-pointer transition-colors duration-150 hover:bg-[var(--fintech-surface-soft)]/70"
                    >
                      <td className="doc-code px-5 py-3.5 font-semibold text-text-primary whitespace-nowrap">
                        {o.orderNumber}
                      </td>
                      <td className="px-5 py-3.5 text-text-secondary tabular-nums whitespace-nowrap">
                        {formatDateShort(o.createdAt)}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <StatusDot tone={orderStatusTone(o.status)} className="text-[12px]">
                          {ORDER_STATUS_LABELS[o.status] ?? o.status}
                        </StatusDot>
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <StatusDot tone={orderStatusTone(o.paymentStatus)} className="text-[12px]">
                          {PAYMENT_STATUS_LABELS[o.paymentStatus] ?? o.paymentStatus}
                        </StatusDot>
                      </td>
                      <td className="max-w-[220px] truncate px-5 py-3.5 text-[12.5px] text-text-secondary">
                        {o.customerNotes || '—'}
                      </td>
                      <td className="px-5 py-3.5 text-right font-semibold tabular-nums whitespace-nowrap">
                        <Money paise={o.totalPaise} />
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <RiArrowRightSLine className="inline h-4 w-4 text-text-tertiary" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}

/* ─── 4. Customer Payment Ledger (READ-ONLY) ──────────────────────────────── */

interface CustomerLedgerData {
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
}

export function CustomerPaymentsPage() {
  const { user, liveTick, toast } = useApp();
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);
  const [statementOpen, setStatementOpen] = useState(false);
  const { data, loading, error, refetch } = useCachedQuery<CustomerLedgerData>(
    'customer:ledger',
    () => apiRequest<CustomerLedgerData>('/api/v1/finance/customer/ledger'),
    {
      refreshToken: liveTick,
      onError: (err) => toast(err.message, 'error'),
    },
  );

  const handleDownload = async (key: string, path: string, filename: string) => {
    if (downloadingKey) return;
    setDownloadingKey(key);
    try {
      await downloadAuthorizedFile(path, filename);
    } catch (err) {
      toast((err as Error).message || 'Could not download PDF', 'error');
    } finally {
      setDownloadingKey(null);
    }
  };

  if (loading && !data) return <PageLoader />;
  if (!data) {
    return (
      <EmptyState
        icon={<RiWallet3Line className="h-6 w-6" />}
        title="Could not load financial ledger"
        description={error?.message || 'Check your connection and try again.'}
        action={<Button onClick={() => void refetch()}>Retry</Button>}
      />
    );
  }

  const paidPct = calculateRatioPercent(data.summary.totalPaidPaise, data.summary.totalBilledPaise);
  const outstandingClamped = Math.max(0, data.summary.outstandingPaise);
  const unpaidInvoicesCount = data.invoices.filter((inv) => inv.outstandingPaise > 0).length;
  const ledgerSpark = data.ledger
    .slice(0, 8)
    .map((e) => Math.max(1, Math.round((e.creditPaise || e.debitPaise) / 1000)))
    .reverse();
  const sparkValues = ledgerSpark.length >= 2 ? ledgerSpark : [1, Math.max(1, paidPct)];

  return (
    <div className="stagger-page space-y-4 lg:space-y-5">
      <DesktopPageHeader
        icon={<RiWallet3Line className="h-5 w-5" />}
        title="Ledger & Invoices"
        countLabel={`${data.invoices.length} invoice${data.invoices.length === 1 ? '' : 's'}`}
        actions={
          <Button variant="secondary" onClick={() => setStatementOpen(true)}>
            <RiFileList3Line className="h-4 w-4" /> Statement PDF
          </Button>
        }
      />

      <div className="flex items-center justify-between gap-2 px-0.5 lg:hidden">
        <PageHeading className="truncate">Account &amp; Ledger</PageHeading>
        <Button
          size="sm"
          variant="secondary"
          className="shrink-0"
          onClick={() => setStatementOpen(true)}
        >
          <RiFileList3Line className="h-3.5 w-3.5" /> Statement
        </Button>
      </div>

      {/* Mobile Compact 3-Up Ledger Strip */}
      <div className="grid grid-cols-3 gap-2 lg:hidden">
        <div className="rounded-2xl border border-border-default bg-[var(--fintech-surface)] px-3 py-2.5">
          <p className="text-[11px] font-medium text-text-secondary">Billed</p>
          <p className="font-display mt-0.5 text-[15px] font-semibold text-text-primary tabular-nums">
            <Money paise={data.summary.totalBilledPaise} compact />
          </p>
        </div>
        <div className="rounded-2xl border border-border-default bg-[var(--fintech-surface)] px-3 py-2.5">
          <p className="text-[11px] font-medium text-text-secondary">Paid</p>
          <p className="font-display mt-0.5 text-[15px] font-semibold text-text-primary tabular-nums">
            <Money paise={data.summary.totalPaidPaise} compact />
          </p>
        </div>
        <div className="rounded-2xl border border-border-default bg-[var(--fintech-surface)] px-3 py-2.5">
          <p className="text-[11px] font-medium text-text-secondary">Due</p>
          <p
            className={`font-display mt-0.5 text-[15px] font-semibold tabular-nums ${
              outstandingClamped > 0
                ? 'text-[#dc2626] dark:text-[#f87171]'
                : 'text-text-primary'
            }`}
          >
            <Money paise={outstandingClamped} compact />
          </p>
        </div>
      </div>

      {/* Desktop 4-Column Dashboard-Matched KPI Row */}
      <section className="stagger-grid hidden grid-cols-2 gap-4 xl:grid-cols-4 lg:grid">
        <div className="fintech-black-card flex flex-col justify-between rounded-2xl p-5 shadow-md">
          <div className="flex items-center justify-between text-[12px] font-medium text-white/70">
            <span>Outstanding Balance</span>
            <span className="tabular-nums">{unpaidInvoicesCount} open</span>
          </div>
          <div className="font-display mt-2.5 text-[28px] font-semibold leading-none tracking-[-0.025em] text-white tabular-nums">
            <Money paise={outstandingClamped} compact animate />
          </div>
          <div>
            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
              <div
                className="anim-sweep h-full rounded-full bg-[#4ade80] transition-[width] duration-700"
                style={{ width: `${paidPct}%` }}
              />
            </div>
            <div className="mt-2.5 flex items-center justify-between text-[12px] text-white/65">
              <span>Read-only ledger</span>
              <span className="tabular-nums">{paidPct}% settled</span>
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-border-default bg-[var(--fintech-surface)] p-5 shadow-[var(--fintech-card-shadow)]">
          <div className="flex items-center justify-between text-[12px] font-medium text-text-secondary">
            <span>Total Billed</span>
            <span className="text-[11px] text-text-tertiary">Issued</span>
          </div>
          <div className="font-display mt-2.5 text-[28px] font-semibold leading-none tracking-[-0.025em] text-text-primary tabular-nums">
            <Money paise={data.summary.totalBilledPaise} compact animate />
          </div>
          <div className="mt-3 flex items-center justify-between text-[12px] text-text-tertiary">
            <span className="tabular-nums">{data.invoices.length} invoices</span>
            <span className="font-semibold text-text-primary">GST ready</span>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-border-default bg-[var(--fintech-surface)] p-5 shadow-[var(--fintech-card-shadow)]">
          <div className="flex items-center justify-between text-[12px] font-medium text-text-secondary">
            <span>Total Paid</span>
            <MiniSparkline values={sparkValues} />
          </div>
          <div className="font-display mt-2.5 text-[28px] font-semibold leading-none tracking-[-0.025em] text-text-primary tabular-nums">
            <Money paise={data.summary.totalPaidPaise} compact animate />
          </div>
          <div className="mt-3 flex items-center justify-between text-[12px] text-text-tertiary">
            <span className="tabular-nums">{data.ledger.length} entries</span>
            <span className="font-semibold text-status-lime-text">Verified</span>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-border-default bg-[var(--fintech-surface)] p-5 shadow-[var(--fintech-card-shadow)]">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[12px] font-medium text-text-secondary">Settlement Ratio</p>
              <p className="font-display mt-2 text-[28px] font-semibold leading-none tracking-[-0.025em] text-text-primary tabular-nums">
                <OdometerPercent value={paidPct} />
              </p>
            </div>
            <CollectionDonut percent={paidPct} size={46} />
          </div>
          <div className="mt-3 flex items-center justify-between text-[12px] text-text-tertiary">
            <span>Maintained by Kalaa</span>
            <span className="font-semibold text-text-primary">Live balance</span>
          </div>
        </div>
      </section>

      {/* Invoices & Ledger: stacked on mobile, 5/7 split on desktop */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start lg:gap-5">
        {/* Invoices */}
        <div className="space-y-2.5 lg:col-span-5">
          <div className="flex min-h-[32px] items-center justify-between px-1">
            <h2 className="text-[15px] font-semibold text-text-primary">Invoices</h2>
          </div>
          {data.invoices.length === 0 ? (
            <Card>
              <p className="text-center text-body-regular text-text-secondary">No invoices issued yet.</p>
            </Card>
          ) : (
            <div className="stagger-grid space-y-2.5">
              {data.invoices.map((inv) => (
                <Card key={inv._id}>
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="doc-code text-[15px] font-semibold tabular-nums">{inv.invoiceNumber}</p>
                      <p className="text-[12px] text-text-secondary">
                        {formatDateShort(inv.issuedAt)}
                      </p>
                    </div>
                    <StatusDot tone={orderStatusTone(inv.status)} className="text-[11.5px]">
                      {inv.status.charAt(0) + inv.status.slice(1).toLowerCase()}
                    </StatusDot>
                  </div>
                  <div className="mt-2.5 grid grid-cols-3 gap-2 border-t border-separator-border pt-2.5 text-[12px]">
                    <div>
                      <span className="text-text-secondary">Amount</span>
                      <p className="font-semibold">
                        <Money paise={inv.grandTotalPaise} />
                      </p>
                    </div>
                    <div>
                      <span className="text-text-secondary">Paid</span>
                      <p className="font-semibold text-status-lime-text">
                        <Money paise={inv.amountPaidPaise} />
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="text-text-secondary">Balance</span>
                      <p className="font-semibold text-status-rose-text">
                        <Money paise={inv.outstandingPaise} />
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="mt-3 w-full"
                    loading={downloadingKey === inv._id}
                    onClick={() =>
                      void handleDownload(
                        inv._id,
                        `/api/v1/finance/invoices/${inv._id}/pdf`,
                        `${inv.invoiceNumber}.pdf`,
                      )
                    }
                  >
                    <RiDownloadLine className="h-3.5 w-3.5" /> Download PDF
                  </Button>
                </Card>
              ))}
            </div>
          )}
        </div>

        {/* Transaction Ledger */}
        <div className="space-y-2.5 lg:col-span-7">
          <div className="flex min-h-[32px] items-center justify-between gap-2 px-1 lg:hidden">
            <h2 className="text-[15px] font-semibold text-text-primary">Transaction History</h2>
          </div>
          {data.ledger.length === 0 ? (
            <Card>
              <p className="text-center text-body-regular text-text-secondary">No transactions yet.</p>
            </Card>
          ) : (
            <>
              <div className="stagger-grid space-y-2 lg:hidden">
                {data.ledger.map((e) => (
                  <Card key={e._id} className="p-3.5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-[13.5px] font-semibold text-text-primary">{e.description}</p>
                        <p className="mt-0.5 text-[11.5px] text-text-secondary tabular-nums">
                          {e.refNumber} · {formatDateShort(e.entryDate)}
                        </p>
                      </div>
                      <div className="shrink-0 text-right tabular-nums">
                        {e.debitPaise > 0 && (
                          <p className="text-[13.5px] font-semibold text-status-rose-text">
                            +<Money paise={e.debitPaise} />
                          </p>
                        )}
                        {e.creditPaise > 0 && (
                          <p className="text-[13.5px] font-semibold text-status-lime-text">
                            -<Money paise={e.creditPaise} />
                          </p>
                        )}
                        <p className="text-[11px] text-text-secondary">
                          Bal: <Money paise={e.runningBalancePaise} />
                        </p>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>

              <section className="hidden overflow-hidden rounded-2xl border border-border-default bg-[var(--fintech-surface)] shadow-[var(--fintech-card-shadow)] lg:block">
                <div className="flex items-center justify-between border-b border-border-default px-5 py-3.5">
                  <div className="flex items-center gap-2">
                    <h2 className="text-[15px] font-semibold text-text-primary">Transaction History</h2>
                    <span className="text-[12px] text-text-tertiary tabular-nums">
                      {data.ledger.length} {data.ledger.length === 1 ? 'entry' : 'entries'}
                    </span>
                  </div>
                  <Button size="sm" variant="secondary" onClick={() => setStatementOpen(true)}>
                    <RiFileList3Line className="h-3.5 w-3.5" /> View Statement
                  </Button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[13.5px]">
                    <thead className="border-b border-border-default bg-[var(--fintech-surface-soft)] text-[11.5px] font-semibold text-text-tertiary">
                      <tr>
                        <th className="px-5 py-3">Reference</th>
                        <th className="px-5 py-3">Description</th>
                        <th className="px-5 py-3">Date</th>
                        <th className="px-5 py-3 text-right">Debit / Credit</th>
                        <th className="px-5 py-3 text-right">Balance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-separator-border">
                      {data.ledger.map((e) => (
                        <tr key={e._id}>
                          <td className="doc-code px-5 py-3.5 font-semibold text-text-primary whitespace-nowrap">
                            {e.refNumber}
                          </td>
                          <td className="px-5 py-3.5 text-text-primary">{e.description}</td>
                          <td className="px-5 py-3.5 text-text-secondary tabular-nums whitespace-nowrap">
                            {formatDateShort(e.entryDate)}
                          </td>
                          <td className="px-5 py-3.5 text-right font-semibold tabular-nums whitespace-nowrap">
                            {e.debitPaise > 0 ? (
                              <span className="text-status-rose-text">+<Money paise={e.debitPaise} /></span>
                            ) : (
                              <span className="text-status-lime-text">-<Money paise={e.creditPaise} /></span>
                            )}
                          </td>
                          <td className="px-5 py-3.5 text-right font-semibold tabular-nums whitespace-nowrap">
                            <Money paise={e.runningBalancePaise} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}
        </div>
      </div>

      <LedgerStatementSheet
        open={statementOpen}
        onClose={() => setStatementOpen(false)}
        customer={{
          customerCode: user?.customerCode ?? 'ACCOUNT',
          name: user?.name ?? 'Customer',
          companyName: user?.companyName ?? user?.name ?? 'Customer Account',
          mobile: user?.mobile ?? '',
          cachedTotalBilledPaise: data.summary.totalBilledPaise,
          cachedTotalPaidPaise: data.summary.totalPaidPaise,
          cachedOutstandingPaise: data.summary.outstandingPaise,
        }}
        entries={data.ledger}
        pdfEndpoint="/api/v1/finance/customer/ledger/pdf"
        filename="Kalaa-Ledger-Statement.pdf"
      />
    </div>
  );
}

/* ─── 5. Customer Profile & Notifications ─────────────────────────────────── */

interface CustomerNotification {
  _id: string;
  title: string;
  body: string;
  createdAt: string;
  isRead: boolean;
}

export function CustomerProfilePage() {
  const { user, logout, theme, toggleTheme, liveTick, toast } = useApp();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [currPwd, setCurrPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);
  const [openSection, setOpenSection] = useState<'password' | 'devices' | 'notifications' | null>(
    () => (searchParams.get('tab') === 'notifications' ? 'notifications' : null),
  );
  const [showAllNotifs, setShowAllNotifs] = useState(false);

  useEffect(() => {
    if (searchParams.get('tab') === 'notifications') {
      setOpenSection('notifications');
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const { data: notifData, refetch: refetchNotifs } = useCachedQuery<{ notifications: CustomerNotification[] }>(
    'customer:notifications',
    () => apiRequest<{ notifications: CustomerNotification[] }>('/api/v1/notifications'),
    {
      refreshToken: liveTick,
      onError: (err) => toast(err.message, 'error'),
    },
  );
  const { data: sessionsList, refetch: refetchSessions } = useCachedQuery<SessionRow[]>(
    'auth:sessions',
    () => apiRequest<SessionRow[]>('/api/v1/auth/sessions'),
  );

  const notifs = notifData?.notifications ?? [];
  const unreadNotifs = notifs.filter((n) => !n.isRead).length;
  const visibleNotifs = showAllNotifs ? notifs.slice(0, 15) : notifs.slice(0, 3);
  const initials = (user?.companyName || user?.name || 'KE').slice(0, 2).toUpperCase();

  const toggleSection = (section: 'password' | 'devices' | 'notifications') => {
    setOpenSection((prev) => (prev === section ? null : section));
  };

  const markNotifRead = async (id: string) => {
    try {
      await apiRequest(`/api/v1/notifications/${id}/read`, { method: 'PATCH' });
      void refetchNotifs();
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const markAllNotifsRead = async () => {
    try {
      await apiRequest('/api/v1/notifications/read-all', { method: 'POST' });
      void refetchNotifs();
      toast('All notifications marked read', 'info');
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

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
      setOpenSection(null);
      toast('Password updated. Please sign in again.', 'success');
      await logout();
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <div className="stagger-page space-y-4 lg:space-y-5">
      <DesktopPageHeader
        icon={<RiUser3Line className="h-5 w-5" />}
        title="Account"
        countLabel={user?.companyName || user?.name}
      />
      <PageHeading className="px-0.5 lg:hidden">Account</PageHeading>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start lg:gap-5">
        {/* Left Column (5 cols desktop, full compact stack mobile) */}
        <div className="space-y-4 lg:col-span-5">
          {/* Compact Monochrome Identity Card */}
          <div className="fintech-black-card rounded-2xl p-4 shadow-lg lg:p-5">
            <div className="relative z-10 flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/15 text-[13px] font-bold text-white">
                  {initials}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-[15px] font-bold leading-tight text-white">
                    {user?.companyName || user?.name}
                  </p>
                  <p className="mt-0.5 truncate text-[12px] text-white/70 tabular-nums">
                    {user?.name} · {user?.mobile}
                  </p>
                </div>
              </div>
              <span className="shrink-0 rounded-full bg-white/12 px-2.5 py-0.5 text-[10px] font-semibold text-white/80">
                Read-only
              </span>
            </div>
          </div>

          {/* Unified Compact Preferences & Actions Card */}
          <Card className="divide-y divide-separator-border overflow-hidden p-0">
            {/* Payment Ledger */}
            <button
              type="button"
              onClick={() => navigate('/customer/payments')}
              className="flex h-11 w-full items-center justify-between px-4 text-left transition-colors hover:bg-[var(--fintech-surface-soft)]/70 cursor-pointer"
            >
              <span className="flex items-center gap-3 text-[14px] font-medium text-text-primary">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--fintech-surface-soft)] text-text-primary">
                  <RiWallet3Line className="h-3.5 w-3.5" />
                </span>
                <span>Payment ledger</span>
              </span>
              <RiArrowRightSLine className="h-4 w-4 text-text-secondary" />
            </button>

            {/* Dark Mode Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              className="flex h-11 w-full items-center justify-between px-4 text-left transition-colors hover:bg-[var(--fintech-surface-soft)]/70 cursor-pointer"
            >
              <span className="flex items-center gap-3 text-[14px] font-medium text-text-primary">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--fintech-surface-soft)] text-text-primary">
                  {theme === 'light' ? (
                    <RiMoonLine className="h-3.5 w-3.5" />
                  ) : (
                    <RiSunLine className="h-3.5 w-3.5" />
                  )}
                </span>
                <span>Dark mode</span>
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  theme === 'dark'
                    ? 'fintech-black-card text-white'
                    : 'bg-[var(--fintech-surface-soft)] text-text-secondary'
                }`}
              >
                {theme === 'dark' ? 'On' : 'Off'}
              </span>
            </button>

            {/* Push Alerts Row */}
            <PushPreferenceRow />

            {/* Collapsible Change Password */}
            <div>
              <button
                type="button"
                onClick={() => toggleSection('password')}
                aria-expanded={openSection === 'password'}
                className="flex h-11 w-full items-center justify-between px-4 text-left transition-colors hover:bg-[var(--fintech-surface-soft)]/70 cursor-pointer"
              >
                <span className="flex items-center gap-3 text-[14px] font-medium text-text-primary">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--fintech-surface-soft)] text-text-primary">
                    <RiLockPasswordLine className="h-3.5 w-3.5" />
                  </span>
                  <span>Change password</span>
                </span>
                <RiArrowDownSLine
                  className={`h-4 w-4 text-text-secondary transition-transform duration-150 ${
                    openSection === 'password' ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {openSection === 'password' && (
                <form
                  onSubmit={handlePasswordChange}
                  className="space-y-2.5 bg-[var(--fintech-surface-soft)]/60 px-4 py-3"
                >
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
                  <Button type="submit" size="sm" loading={savingPwd} className="w-full rounded-full">
                    Update Password
                  </Button>
                </form>
              )}
            </div>

            {/* Mobile Collapsible Active Devices */}
            <div className="lg:hidden">
              <button
                type="button"
                onClick={() => toggleSection('devices')}
                aria-expanded={openSection === 'devices'}
                className="flex h-11 w-full items-center justify-between px-4 text-left transition-colors hover:bg-[var(--fintech-surface-soft)]/70 cursor-pointer"
              >
                <span className="flex items-center gap-3 text-[14px] font-medium text-text-primary">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--fintech-surface-soft)] text-text-primary">
                    <RiComputerLine className="h-3.5 w-3.5" />
                  </span>
                  <span>Active devices</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="rounded-full bg-[var(--fintech-surface-soft)] px-2 py-0.5 text-[11px] font-semibold text-text-secondary tabular-nums">
                    {sessionsList?.length ?? 1}
                  </span>
                  <RiArrowDownSLine
                    className={`h-4 w-4 text-text-secondary transition-transform duration-150 ${
                      openSection === 'devices' ? 'rotate-180' : ''
                    }`}
                  />
                </span>
              </button>
              {openSection === 'devices' && (
                <div className="px-3.5 py-3">
                  <SessionsCard embedded onSessionsChange={() => void refetchSessions()} />
                </div>
              )}
            </div>

            {/* Mobile Collapsible Notifications */}
            <div className="lg:hidden">
              <button
                type="button"
                onClick={() => toggleSection('notifications')}
                aria-expanded={openSection === 'notifications'}
                className="flex h-11 w-full items-center justify-between px-4 text-left transition-colors hover:bg-[var(--fintech-surface-soft)]/70 cursor-pointer"
              >
                <span className="flex items-center gap-3 text-[14px] font-medium text-text-primary">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--fintech-surface-soft)] text-text-primary">
                    <RiNotification3Line className="h-3.5 w-3.5" />
                  </span>
                  <span>Notifications</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="rounded-full bg-[var(--fintech-surface-soft)] px-2 py-0.5 text-[11px] font-semibold text-text-secondary tabular-nums">
                    {unreadNotifs > 0 ? `${unreadNotifs} new` : notifs.length}
                  </span>
                  <RiArrowDownSLine
                    className={`h-4 w-4 text-text-secondary transition-transform duration-150 ${
                      openSection === 'notifications' ? 'rotate-180' : ''
                    }`}
                  />
                </span>
              </button>
              {openSection === 'notifications' && (
                <div className="space-y-2 bg-[var(--fintech-surface-soft)]/50 px-4 py-3">
                  {unreadNotifs > 0 && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => void markAllNotifsRead()}
                        className="text-[11.5px] font-semibold text-text-primary underline-offset-2 hover:underline cursor-pointer"
                      >
                        Mark all read
                      </button>
                    </div>
                  )}
                  {notifs.length === 0 ? (
                    <p className="py-1 text-center text-[12.5px] text-text-secondary">
                      No notifications yet.
                    </p>
                  ) : (
                    <>
                      <div className="divide-y divide-separator-border">
                        {visibleNotifs.map((n) => (
                          <button
                            type="button"
                            key={n._id}
                            onClick={() => !n.isRead && void markNotifRead(n._id)}
                            className="w-full py-2 text-left first:pt-0 last:pb-0 cursor-pointer"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-[13px] font-semibold text-text-primary">{n.title}</p>
                              {!n.isRead && <span className="h-2 w-2 shrink-0 rounded-full bg-text-primary" />}
                            </div>
                            <p className="mt-0.5 text-[12px] text-text-secondary">{n.body}</p>
                            <p className="mt-0.5 text-[10.5px] text-text-tertiary tabular-nums">
                              {new Date(n.createdAt).toLocaleString('en-IN')}
                            </p>
                          </button>
                        ))}
                      </div>
                      {notifs.length > 3 && (
                        <button
                          type="button"
                          onClick={() => setShowAllNotifs((s) => !s)}
                          className="w-full pt-1 text-center text-[12px] font-semibold text-text-primary cursor-pointer"
                        >
                          {showAllNotifs ? 'Show less' : `Show all (${Math.min(notifs.length, 15)})`}
                        </button>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          </Card>

          {/* Clean Monochrome Sign Out Pill */}
          <button
            type="button"
            onClick={() => void logout()}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-border-default bg-[var(--fintech-surface)] text-body-semibold text-[#dc2626] shadow-[var(--fintech-card-shadow)] transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring dark:text-[#f87171] cursor-pointer"
          >
            <RiLogoutBoxRLine className="h-4 w-4" />
            <span>Sign Out</span>
          </button>
        </div>

        {/* Right Column (7 cols desktop): Overview Strip, Sessions & Notifications */}
        <div className="hidden space-y-4 lg:col-span-7 lg:block">
          <div className="grid grid-cols-3 gap-4">
            <div className="rounded-2xl border border-border-default bg-[var(--fintech-surface)] p-4 shadow-[var(--fintech-card-shadow)]">
              <p className="text-[11.5px] font-medium text-text-secondary">Account Code</p>
              <p className="doc-code mt-1.5 truncate text-[16px] font-semibold text-text-primary tabular-nums">
                {user?.customerCode || 'STANDARD'}
              </p>
            </div>
            <div className="rounded-2xl border border-border-default bg-[var(--fintech-surface)] p-4 shadow-[var(--fintech-card-shadow)]">
              <p className="text-[11.5px] font-medium text-text-secondary">Signed-in Devices</p>
              <p className="font-display mt-1.5 text-[20px] font-semibold leading-none text-text-primary tabular-nums">
                {sessionsList?.length ?? 0}
              </p>
            </div>
            <div className="rounded-2xl border border-border-default bg-[var(--fintech-surface)] p-4 shadow-[var(--fintech-card-shadow)]">
              <p className="text-[11.5px] font-medium text-text-secondary">Unread Alerts</p>
              <p className="font-display mt-1.5 text-[20px] font-semibold leading-none text-text-primary tabular-nums">
                {unreadNotifs}
              </p>
            </div>
          </div>

          <SessionsCard onSessionsChange={() => void refetchSessions()} />

          <section className="overflow-hidden rounded-2xl border border-border-default bg-[var(--fintech-surface)] shadow-[var(--fintech-card-shadow)]">
            <div className="flex items-center justify-between border-b border-border-default px-5 py-3.5">
              <div className="flex items-center gap-2 text-[15px] font-semibold text-text-primary">
                <RiNotification3Line className="h-4 w-4 text-text-secondary" />
                <span>Recent Notifications</span>
                {unreadNotifs > 0 && (
                  <span className="rounded-full bg-[var(--fintech-surface-soft)] px-2 py-0.5 text-[11px] font-semibold text-text-secondary tabular-nums">
                    {unreadNotifs} unread
                  </span>
                )}
              </div>
              <div className="flex items-center gap-3">
                {unreadNotifs > 0 && (
                  <button
                    type="button"
                    onClick={() => void markAllNotifsRead()}
                    className="text-[12px] font-semibold text-text-primary hover:underline cursor-pointer"
                  >
                    Mark all read
                  </button>
                )}
                {notifs.length > 3 && (
                  <button
                    type="button"
                    onClick={() => setShowAllNotifs((s) => !s)}
                    className="text-[12px] font-semibold text-text-secondary hover:text-text-primary cursor-pointer"
                  >
                    {showAllNotifs ? 'Show less' : `See all (${Math.min(notifs.length, 15)})`}
                  </button>
                )}
              </div>
            </div>

            {notifs.length === 0 ? (
              <p className="px-5 py-6 text-center text-[13px] text-text-secondary">
                No notifications yet.
              </p>
            ) : (
              <div className="divide-y divide-separator-border px-5">
                {visibleNotifs.map((n) => (
                  <button
                    type="button"
                    key={n._id}
                    onClick={() => !n.isRead && void markNotifRead(n._id)}
                    className="w-full py-3.5 text-left transition-colors hover:bg-[var(--fintech-surface-soft)]/50 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[13.5px] font-semibold text-text-primary">{n.title}</p>
                      {!n.isRead && <span className="h-2 w-2 shrink-0 rounded-full bg-text-primary" />}
                    </div>
                    <p className="mt-0.5 text-[12px] text-text-secondary">{n.body}</p>
                    <p className="mt-0.5 text-[11px] text-text-tertiary tabular-nums">
                      {new Date(n.createdAt).toLocaleString('en-IN')}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
