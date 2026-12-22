import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useCachedQuery } from '@/hooks/use-cached-query';
import { useDashboardPanel } from '@/hooks/use-dashboard-panel';
import { invalidateCache } from '@/lib/cache';
import { DesktopToolbar } from '@/components/DesktopToolbar';
import { RecordPaymentSheet } from '@/components/RecordPaymentSheet';
import { AdminCustomersPage, AdminProductsPage } from './AdminCatalogCustomers';
import { AdminPaymentsPage } from './AdminFinanceSettings';
import {
  RiAddLine,
  RiArrowDownSLine,
  RiArrowLeftLine,
  RiCheckLine,
  RiCloseLine,
  RiEditLine,
  RiFileTextLine,
  RiTruckLine,
  RiDownloadLine,
  RiArrowRightSLine,
  RiErrorWarningLine,
  RiEyeLine,
  RiEyeOffLine,
  RiHistoryLine,
  RiStickyNoteLine,
  RiFileList3Line,
} from '@remixicon/react';
import { InvoiceViewSheet } from '@/components/InvoiceViewSheet';
import {
  CollectionDonut,
  MiniSparkline,
  OdometerPercent,
  PipelineStageBar,
} from '@/components/VisualAids';
import {
  ORDER_FILTER_STATUSES,
  ORDER_STATUS_LABELS,
  ORDER_STATUS_TRANSITIONS,
  PAYMENT_STATUS_LABELS,
  calcLineTotalPaise,
  calculateRatioPercent,
  paiseToRupees,
  rupeesToPaise,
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
import { DesktopAnalyticsChart } from '../../components/DesktopAnalyticsChart';

interface OrderSummary {
  _id: string;
  orderNumber: string;
  customerSnapshot: { name: string; companyName: string; mobile: string; customerCode: string };
  subtotalPaise: number;
  gstPaise: number;
  totalPaise: number;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  customerNotes?: string;
  internalNotes?: string;
  cancelReason?: string;
  confirmedAt?: string;
  cancelledAt?: string;
  createdAt: string;
}

interface OrderDetailPayload {
  order: OrderSummary;
  items: Array<{
    _id: string;
    productSnapshot: { name: string; sku?: string; variantLabel?: string; unit: string };
    orderedQty: number;
    dispatchedQty: number;
    deliveredQty: number;
    remainingQty: number;
    unitPricePaise: number;
    lineTotalPaise: number;
  }>;
  deliveries: Array<{
    _id: string;
    deliveryDate: string;
    notes?: string;
    items: Array<{
      orderItemId: string;
      productName: string;
      dispatchedQty: number;
      deliveredQty: number;
    }>;
  }>;
  invoice?: {
    _id: string;
    invoiceNumber: string;
    status: string;
    grandTotalPaise: number;
    outstandingPaise: number;
    issuedAt: string;
  };
}

interface AdminDashboardStats {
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
}

export function AdminDashboardPage() {
  const { user, liveTick, toast } = useApp();
  const navigate = useNavigate();
  const { panel, orderId, from, filter, openPanel, closePanel } = useDashboardPanel();
  const [hideBalance, setHideBalance] = useState(false);
  const [recordPaymentOpen, setRecordPaymentOpen] = useState(false);

  const { data: stats, loading, refetch } = useCachedQuery<AdminDashboardStats>(
    'admin:dashboard',
    () => apiRequest<AdminDashboardStats>('/api/v1/settings/dashboard'),
    {
      refreshToken: liveTick,
      onError: (err) => toast(err.message, 'error'),
    },
  );

  if (loading && !stats) return <PageLoader />;
  if (!stats) {
    return (
      <EmptyState
        icon={<RiErrorWarningLine className="h-6 w-6" />}
        title="Unable to load dashboard"
        description="Check your connection and retry."
        action={<Button onClick={() => void refetch()}>Retry</Button>}
      />
    );
  }

  const collectionPct = calculateRatioPercent(
    stats.totalPaymentsReceivedPaise,
    stats.totalSalesPaise,
  );
  const firstName = (user?.name?.trim() || 'Admin').split(/\s+/)[0] || 'Admin';
  const sparkValues = stats.recentOrders.map((o) => o.totalPaise);
  const pipelineSegments = [
    { label: 'New', count: stats.newOrders, colorClass: 'bg-[#2563eb] dark:bg-[#60a5fa]' },
    { label: 'In Progress', count: stats.processingOrders, colorClass: 'bg-[#d97706] dark:bg-[#fbbf24]' },
    { label: 'Delivered', count: stats.deliveredOrders, colorClass: 'bg-[#16a34a] dark:bg-[#4ade80]' },
  ];

  return (
    <div className="stagger-page space-y-4 lg:space-y-6">
      <GreetingHeader
        greeting={getTimeGreeting()}
        name={firstName}
        subtitle={formatTodayLong()}
        actions={
          <>
            <Button variant="secondary" onClick={() => openPanel('orders')}>
              Orders
            </Button>
            <Button onClick={() => setRecordPaymentOpen(true)}>
              <RiAddLine className="h-4 w-4" /> Record Payment
            </Button>
          </>
        }
      />

      {/* MOBILE ADMIN HOME */}
      <div className="stagger-page space-y-3.5 lg:hidden">
        {/* Hero Outstanding Card */}
        <div className="fintech-black-card rounded-2xl p-4 shadow-md sm:p-5">
          <p className="text-[11px] font-semibold tracking-wider uppercase text-white/65">
            Total Outstanding
          </p>
          <div className="mt-1.5 flex items-center justify-between gap-2">
            <span className="font-display text-[32px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-white">
              {hideBalance ? '₹ ••••••' : <Money paise={stats.totalOutstandingPaise} compact animate />}
            </span>
            <button
              type="button"
              onClick={() => setHideBalance((v) => !v)}
              aria-label={hideBalance ? 'Show amounts' : 'Hide amounts'}
              className="flex h-8 w-8 items-center justify-center rounded-full text-white/70 transition-opacity hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 cursor-pointer"
            >
              {hideBalance ? <RiEyeLine className="h-4 w-4" /> : <RiEyeOffLine className="h-4 w-4" />}
            </button>
          </div>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
            <div
              className="anim-sweep h-full rounded-full bg-[#4ade80] transition-[width] duration-700"
              style={{ width: `${collectionPct}%` }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between text-[11.5px] text-white/70 tabular-nums">
            <span>{collectionPct}% collected</span>
            <span>
              {hideBalance ? '••••' : <Money paise={stats.totalPaymentsReceivedPaise} compact />} of{' '}
              {hideBalance ? '••••' : <Money paise={stats.totalSalesPaise} compact />}
            </span>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <Button
              variant="hero"
              onClick={() => setRecordPaymentOpen(true)}
              className="w-full text-[12.5px]"
            >
              <RiAddLine className="h-4 w-4 shrink-0" />
              Record Payment
            </Button>
            <button
              type="button"
              onClick={() => openPanel('orders')}
              className="flex h-9 w-full items-center justify-center gap-1.5 rounded-[10px] bg-white/15 px-3 text-[12.5px] font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 cursor-pointer"
            >
              <RiFileList3Line className="h-4 w-4 shrink-0" />
              View Orders
            </button>
          </div>
        </div>

        {/* Visual 2-Up Strip */}
        <div className="grid grid-cols-2 items-stretch gap-2.5">
          <button
            type="button"
            onClick={() => openPanel('payments')}
            className="flex h-full flex-col justify-between rounded-2xl border border-border-default bg-[var(--fintech-surface)] p-3.5 text-left shadow-[var(--fintech-card-shadow)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring cursor-pointer"
          >
            <div className="flex w-full items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11.5px] font-medium text-text-secondary">Collection</p>
                <p className="font-display mt-1 text-[22px] font-semibold leading-none text-text-primary tabular-nums">
                  <OdometerPercent value={collectionPct} />
                </p>
              </div>
              <CollectionDonut percent={collectionPct} size={40} />
            </div>
            <p className="mt-3 text-[11px] text-text-tertiary">Synced with ledger</p>
          </button>

          <button
            type="button"
            onClick={() => openPanel('orders')}
            className="flex h-full flex-col justify-between rounded-2xl border border-border-default bg-[var(--fintech-surface)] p-3.5 text-left shadow-[var(--fintech-card-shadow)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring cursor-pointer"
          >
            <div className="w-full">
              <p className="text-[11.5px] font-medium text-text-secondary">Pipeline</p>
              <p className="font-display mt-1 text-[22px] font-semibold leading-none text-text-primary tabular-nums">
                <OdometerText value={`${stats.newOrders + stats.processingOrders} Active`} />
              </p>
              <PipelineStageBar segments={pipelineSegments} className="mt-2.5" />
            </div>
            <p className="mt-2.5 text-[11px] text-text-tertiary">
              {stats.newOrders} new · {stats.deliveredOrders} delivered
            </p>
          </button>
        </div>

        {/* Visual Sparkline + Attention Queue */}
        <Card className="space-y-2.5 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[13.5px] font-semibold text-text-primary">Order Volume</p>
              <p className="text-[11.5px] text-text-secondary tabular-nums">
                <Money paise={stats.totalSalesPaise} compact /> across {stats.totalOrders} orders
              </p>
            </div>
            <MiniSparkline values={sparkValues} width={72} height={24} />
          </div>
          <div className="space-y-1.5 border-t border-separator-border pt-2.5">
            <button
              type="button"
              onClick={() =>
                openPanel('customers', {
                  filter: stats.pendingApprovals > 0 ? 'PENDING' : undefined,
                })
              }
              className="flex w-full items-center justify-between rounded-xl bg-[var(--fintech-surface-soft)] px-3 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring cursor-pointer"
            >
              <span className="text-[12px] font-semibold text-text-primary">
                {stats.pendingApprovals} Pending Client Signups
              </span>
              <StatusDot tone={stats.pendingApprovals > 0 ? 'orange' : 'green'} className="text-[11.5px]">
                {stats.pendingApprovals > 0 ? 'Review' : 'Clear'}
              </StatusDot>
            </button>
          </div>
        </Card>

        {/* Mobile Recent Orders */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between px-0.5">
            <h2 className="text-[15px] font-semibold text-text-primary">Recent Orders</h2>
            <button
              type="button"
              onClick={() => openPanel('orders')}
              className="rounded text-caption-1-semibold text-text-secondary hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring cursor-pointer"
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
            <div className="stagger-grid space-y-2">
              {stats.recentOrders.map((order) => (
                <Card
                  key={order._id}
                  onClick={() => openPanel('order', { orderId: order._id })}
                  className="p-3"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-[13.5px] font-semibold text-text-primary">
                        {order.customerSnapshot.companyName}
                      </p>
                      <p className="mt-0.5 truncate text-[11.5px] text-text-secondary">
                        <span className="doc-code font-medium text-text-primary">{order.orderNumber}</span> ·{' '}
                        {order.customerSnapshot.name}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-[13.5px] font-bold text-text-primary tabular-nums">
                        <Money paise={order.totalPaise} />
                      </p>
                      <div className="mt-0.5 flex justify-end">
                        <StatusDot tone={orderStatusTone(order.status)} className="text-[11px] text-text-secondary">
                          {ORDER_STATUS_LABELS[order.status]}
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

      {/* DESKTOP FULL-WIDTH WORKSPACE */}
      <div className="hidden space-y-5 lg:block">
        {/* Row 1: Responsive 2->4 Column Visual KPI Bento */}
        <section className="stagger-grid grid grid-cols-2 gap-4 xl:grid-cols-4">
          <div className="fintech-black-card flex flex-col justify-between rounded-2xl p-5 shadow-md">
            <div className="flex items-center justify-between text-[12px] font-medium text-white/70">
              <span>Total Outstanding</span>
              <button
                type="button"
                onClick={() => setHideBalance((v) => !v)}
                aria-label={hideBalance ? 'Show amounts' : 'Hide amounts'}
                className="flex h-6 w-6 items-center justify-center rounded-full text-white/75 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                {hideBalance ? <RiEyeLine className="h-3.5 w-3.5" /> : <RiEyeOffLine className="h-3.5 w-3.5" />}
              </button>
            </div>
            <div className="font-display mt-2.5 text-[28px] font-semibold leading-none tracking-[-0.025em] text-white tabular-nums">
              {hideBalance ? '₹ ••••••' : <Money paise={stats.totalOutstandingPaise} compact animate />}
            </div>
            <div>
              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                <div
                  className="anim-sweep h-full rounded-full bg-[#4ade80] transition-[width] duration-700"
                  style={{ width: `${collectionPct}%` }}
                />
              </div>
              <div className="mt-2.5 flex items-center justify-between text-[12px] text-white/65">
                <span>{stats.totalCustomers} active clients</span>
                <span className="tabular-nums">{collectionPct}% collected</span>
              </div>
            </div>
          </div>

          <div
            onClick={() => openPanel('orders')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                openPanel('orders');
              }
            }}
            role="button"
            tabIndex={0}
            className="flex cursor-pointer flex-col justify-between rounded-2xl border border-border-default bg-[var(--fintech-surface)] p-5 shadow-[var(--fintech-card-shadow)] transition-all duration-150 hover:-translate-y-0.5 hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
          >
            <div className="flex items-center justify-between text-[12px] font-medium text-text-secondary">
              <span>Total Sales (Billed)</span>
              <MiniSparkline values={sparkValues} />
            </div>
            <div className="font-display mt-2.5 text-[28px] font-semibold leading-none tracking-[-0.025em] text-text-primary tabular-nums">
              {hideBalance ? '₹ ••••••' : <Money paise={stats.totalSalesPaise} compact animate />}
            </div>
            <div className="mt-3 flex items-center justify-between text-[12px] text-text-tertiary">
              <span>{stats.totalOrders} total orders</span>
              <span className="font-semibold text-status-lime-text">{stats.deliveredOrders} delivered</span>
            </div>
          </div>

          <div
            onClick={() => openPanel('payments')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                openPanel('payments');
              }
            }}
            role="button"
            tabIndex={0}
            className="flex cursor-pointer flex-col justify-between rounded-2xl border border-border-default bg-[var(--fintech-surface)] p-5 shadow-[var(--fintech-card-shadow)] transition-all duration-150 hover:-translate-y-0.5 hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[12px] font-medium text-text-secondary">Collection Rate</p>
                <div className="font-display mt-2.5 text-[28px] font-semibold leading-none tracking-[-0.025em] text-text-primary tabular-nums">
                  <OdometerPercent value={collectionPct} />
                </div>
              </div>
              <CollectionDonut percent={collectionPct} size={50} />
            </div>
            <div className="mt-3 flex items-center justify-between text-[12px] text-text-tertiary">
              <span>
                {hideBalance ? '₹ ••••' : <Money paise={stats.totalPaymentsReceivedPaise} compact />} received
              </span>
              <span className="font-semibold text-status-lime-text">Synced</span>
            </div>
          </div>

          <div
            onClick={() => openPanel('orders')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                openPanel('orders');
              }
            }}
            role="button"
            tabIndex={0}
            className="flex cursor-pointer flex-col justify-between rounded-2xl border border-border-default bg-[var(--fintech-surface)] p-5 shadow-[var(--fintech-card-shadow)] transition-all duration-150 hover:-translate-y-0.5 hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
          >
            <div className="flex items-center justify-between text-[12px] font-medium text-text-secondary">
              <span>Active Pipeline</span>
              <span className="text-[11px] text-text-tertiary">{stats.totalOrders} total</span>
            </div>
            <div className="font-display mt-2.5 text-[28px] font-semibold leading-none tracking-[-0.025em] text-text-primary tabular-nums">
              <OdometerText value={`${stats.newOrders + stats.processingOrders} Orders`} />
            </div>
            <div>
              <PipelineStageBar segments={pipelineSegments} className="mt-3" />
              <div className="mt-2.5 flex items-center justify-between text-[12px] text-text-tertiary">
                <span>{stats.newOrders} new · {stats.processingOrders} in progress</span>
                <span className="font-semibold text-text-primary">{stats.totalProducts} SKUs</span>
              </div>
            </div>
          </div>
        </section>

        {/* Row 2: 8-Col Recharts Area Chart + 4-Col Action Queue */}
        <section className="grid grid-cols-1 items-stretch gap-4 xl:grid-cols-12">
          <div className="xl:col-span-8">
            <DesktopAnalyticsChart
              orders={stats.recentOrders}
              title="Order Volume & Billing"
              subtitle="Latest billed orders across accounts"
            />
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-border-default bg-[var(--fintech-surface)] p-5 shadow-[var(--fintech-card-shadow)] xl:col-span-4">
            <div>
              <h3 className="text-[15px] font-semibold tracking-[-0.01em] text-text-primary">
                Needs Attention
              </h3>
              <p className="mt-0.5 text-[12.5px] text-text-secondary">
                Approvals, incoming orders, and receivables
              </p>

              <div className="mt-4 space-y-2.5">
                <button
                  type="button"
                  onClick={() =>
                    openPanel('customers', {
                      filter: stats.pendingApprovals > 0 ? 'PENDING' : undefined,
                    })
                  }
                  className="flex w-full items-center justify-between rounded-xl bg-[var(--fintech-surface-soft)] px-3.5 py-3 text-left transition-opacity hover:opacity-85 cursor-pointer"
                >
                  <div>
                    <p className="text-[13px] font-semibold text-text-primary">
                      {stats.pendingApprovals} Pending Client Signups
                    </p>
                    <p className="text-[11.5px] text-text-secondary">
                      {stats.pendingApprovals > 0 ? 'Waiting for approval' : 'All signups reviewed'}
                    </p>
                  </div>
                  <StatusDot tone={stats.pendingApprovals > 0 ? 'orange' : 'green'} className="text-[12px]">
                    {stats.pendingApprovals > 0 ? 'Review' : 'Clear'}
                  </StatusDot>
                </button>

                <button
                  type="button"
                  onClick={() => openPanel('orders')}
                  className="flex w-full items-center justify-between rounded-xl bg-[var(--fintech-surface-soft)] px-3.5 py-3 text-left transition-opacity hover:opacity-85 cursor-pointer"
                >
                  <div>
                    <p className="text-[13px] font-semibold text-text-primary">
                      {stats.newOrders} New Orders
                    </p>
                    <p className="text-[11.5px] text-text-secondary">
                      {stats.processingOrders} currently in dispatch
                    </p>
                  </div>
                  <StatusDot tone={stats.newOrders > 0 ? 'blue' : 'neutral'} className="text-[12px]">
                    {stats.newOrders > 0 ? 'Open' : '0'}
                  </StatusDot>
                </button>

                <button
                  type="button"
                  onClick={() => openPanel('payments')}
                  className="flex w-full items-center justify-between rounded-xl bg-[var(--fintech-surface-soft)] px-3.5 py-3 text-left transition-opacity hover:opacity-85 cursor-pointer"
                >
                  <div>
                    <p className="text-[13px] font-semibold text-text-primary">
                      Receivables Ledger
                    </p>
                    <p className="text-[11.5px] text-text-secondary">
                      Record payments or send reminders
                    </p>
                  </div>
                  <RiArrowRightSLine className="h-4 w-4 text-text-secondary" />
                </button>
              </div>
            </div>

            <div className="mt-4 border-t border-separator-border pt-3.5">
              <div className="mb-1.5 flex items-center justify-between text-[12px] font-semibold text-text-primary">
                <span>Collection Ratio</span>
                <span className="tabular-nums">{collectionPct}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--fintech-surface-soft)]">
                <div
                  className="anim-sweep h-full rounded-full bg-text-primary transition-[width] duration-700"
                  style={{ width: `${collectionPct}%` }}
                />
              </div>
            </div>
          </div>
        </section>

        {/* Row 3: Full-Width Recent Orders Table */}
        <section className="overflow-hidden rounded-2xl border border-border-default bg-[var(--fintech-surface)] shadow-[var(--fintech-card-shadow)]">
          <div className="flex items-center justify-between border-b border-border-default px-5 py-3.5">
            <div>
              <h2 className="text-[15px] font-semibold text-text-primary">Recent Orders</h2>
              <p className="text-[12px] text-text-secondary">
                Click any order row to open items, partial deliveries, and invoices
              </p>
            </div>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => openPanel('orders')}
            >
              View all orders <RiArrowRightSLine className="h-3.5 w-3.5" />
            </Button>
          </div>

          {stats.recentOrders.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<RiFileTextLine className="h-6 w-6" />}
                title="No orders yet"
                description="New customer orders will appear here live."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13.5px]">
                <thead className="border-b border-border-default bg-[var(--fintech-surface-soft)] text-[11.5px] font-semibold text-text-tertiary">
                  <tr>
                    <th className="px-5 py-3">Order ID</th>
                    <th className="px-5 py-3">Customer</th>
                    <th className="px-5 py-3">Date</th>
                    <th className="px-5 py-3">Payment</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-separator-border">
                  {stats.recentOrders.map((order) => (
                    <tr
                      key={order._id}
                      onClick={() => openPanel('order', { orderId: order._id })}
                      className="cursor-pointer transition-colors hover:bg-[var(--fintech-surface-soft)]/70"
                    >
                      <td className="doc-code px-5 py-3.5 font-semibold text-text-primary">
                        {order.orderNumber}
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-text-primary">
                          {order.customerSnapshot.companyName}
                        </p>
                        <p className="text-[12px] text-text-secondary">
                          {order.customerSnapshot.name}
                        </p>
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
                          {PAYMENT_STATUS_LABELS[order.paymentStatus]}
                        </StatusDot>
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusDot tone={orderStatusTone(order.status)} className="text-[12px]">
                          {ORDER_STATUS_LABELS[order.status]}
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

      {/* Right-Side Slide-In Panel for Dashboard Subpages */}
      <Sheet
        open={Boolean(panel)}
        onClose={closePanel}
        size="xl"
        title={
          panel === 'orders'
            ? 'Orders'
            : panel === 'order'
              ? 'Order Details'
              : panel === 'payments'
                ? 'Payments & Ledger'
                : panel === 'customers'
                  ? 'Customers'
                  : 'Products'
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
                  ? `/admin/orders/${orderId}`
                  : panel === 'payments'
                    ? '/admin/payments'
                    : panel === 'customers'
                      ? '/admin/customers'
                      : panel === 'products'
                        ? '/admin/products'
                        : '/admin/orders';
              closePanel();
              navigate(target);
            }}
          >
            Full Page
          </Button>
        }
      >
        {panel === 'orders' && (
          <AdminOrdersPage
            onSelectOrder={(selectedId) =>
              openPanel('order', { orderId: selectedId, from: 'orders' })
            }
          />
        )}
        {panel === 'order' && orderId && (
          <AdminOrderDetailPage
            key={orderId}
            orderId={orderId}
            onBack={() => (from === 'orders' ? openPanel('orders') : closePanel())}
          />
        )}
        {panel === 'payments' && <AdminPaymentsPage />}
        {panel === 'customers' && (
          <AdminCustomersPage key={filter ?? 'ALL'} initialFilter={filter ?? ''} />
        )}
        {panel === 'products' && <AdminProductsPage />}
      </Sheet>

      {/* Direct Record Payment Slide-In Drawer over Dashboard */}
      <RecordPaymentSheet
        open={recordPaymentOpen}
        onClose={() => setRecordPaymentOpen(false)}
        onSuccess={() => {
          void refetch();
        }}
      />
    </div>
  );
}

/* ─── Admin Orders Listing (Full-Width Dashboard Style) ───────────────────── */

export function AdminOrdersPage({
  onSelectOrder,
}: {
  onSelectOrder?: (id: string) => void;
} = {}) {
  const navigate = useNavigate();
  const { liveTick, toast } = useApp();
  const openOrder = (id: string) => {
    if (onSelectOrder) onSelectOrder(id);
    else navigate(`/admin/orders/${id}`);
  };

  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'grouped' | 'list'>('grouped');
  const [expandedCustomers, setExpandedCustomers] = useState<Record<string, boolean>>({});

  const params = statusFilter !== 'ALL' ? `?status=${statusFilter}` : '';
  const {
    data: orders = [],
    loading,
    error: ordersError,
    refetch: load,
  } = useCachedQuery<OrderSummary[]>(
    `admin:orders:${statusFilter}`,
    () => apiRequest<OrderSummary[]>(`/api/v1/orders${params}`),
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
              o.customerSnapshot.companyName.toLowerCase().includes(normalizedQuery) ||
              o.customerSnapshot.name.toLowerCase().includes(normalizedQuery) ||
              o.customerSnapshot.mobile.toLowerCase().includes(normalizedQuery) ||
              o.customerSnapshot.customerCode.toLowerCase().includes(normalizedQuery),
          )
        : orders,
    [orders, normalizedQuery],
  );

  const customerGroups = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        companyName: string;
        customerName: string;
        orders: OrderSummary[];
        latestAtMs: number;
        latestDate: string;
        totalPaise: number;
      }
    >();

    for (const o of filteredOrders) {
      const key =
        o.customerSnapshot.customerCode?.trim() ||
        o.customerSnapshot.companyName?.trim().toLowerCase() ||
        o._id;
      const ts = new Date(o.createdAt).getTime() || 0;
      const existing = map.get(key);
      if (existing) {
        existing.orders.push(o);
        existing.totalPaise += o.totalPaise;
        if (ts > existing.latestAtMs) {
          existing.latestAtMs = ts;
          existing.latestDate = o.createdAt;
        }
      } else {
        map.set(key, {
          key,
          companyName: o.customerSnapshot.companyName,
          customerName: o.customerSnapshot.name,
          orders: [o],
          latestAtMs: ts,
          latestDate: o.createdAt,
          totalPaise: o.totalPaise,
        });
      }
    }

    return Array.from(map.values())
      .map((g) => ({
        ...g,
        orders: [...g.orders].sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        ),
      }))
      .sort((a, b) => b.latestAtMs - a.latestAtMs);
  }, [filteredOrders]);

  const toggleCustomerGroup = (key: string) => {
    setExpandedCustomers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const orderStatusDotClass = (s: OrderStatus): string => {
    if (s === 'DELIVERED') return 'bg-[#16a34a] dark:bg-[#4ade80]';
    if (s === 'CANCELLED') return 'bg-[#dc2626] dark:bg-[#f87171]';
    if (s === 'NEW_ORDER' || s === 'CONFIRMED') return 'bg-[#2563eb] dark:bg-[#60a5fa]';
    return 'bg-[#ea580c] dark:bg-[#fb923c]';
  };

  const newCount = filteredOrders.filter((o) => o.status === 'NEW_ORDER').length;
  const confirmedCount = filteredOrders.filter((o) => o.status === 'CONFIRMED').length;
  const processingCount = filteredOrders.filter((o) =>
    ['PROCESSING', 'READY_FOR_DISPATCH'].includes(o.status),
  ).length;
  const dispatchedCount = filteredOrders.filter((o) =>
    ['DISPATCHED', 'PARTIALLY_DELIVERED'].includes(o.status),
  ).length;
  const inProgressCount = confirmedCount + processingCount + dispatchedCount;
  const deliveredCount = filteredOrders.filter((o) => o.status === 'DELIVERED').length;
  const nonCancelledOrders = filteredOrders.filter((o) => o.status !== 'CANCELLED');
  const filteredVolumePaise = nonCancelledOrders.reduce((sum, o) => sum + o.totalPaise, 0);
  const deliveredPct = calculateRatioPercent(deliveredCount, nonCancelledOrders.length);
  const sparkValues = filteredOrders.slice(0, 10).map((o) => o.totalPaise);
  const pipelineSegments = [
    { label: 'New', count: newCount, colorClass: 'bg-[#2563eb] dark:bg-[#60a5fa]' },
    { label: 'In Progress', count: inProgressCount, colorClass: 'bg-[#d97706] dark:bg-[#fbbf24]' },
    { label: 'Delivered', count: deliveredCount, colorClass: 'bg-[#16a34a] dark:bg-[#4ade80]' },
  ];

  const filters = ['ALL', ...ORDER_FILTER_STATUSES];

  return (
    <div className="stagger-page space-y-4 lg:space-y-5">
      <DesktopPageHeader
        icon={<RiFileList3Line className="h-5 w-5" />}
        title="Orders"
        countLabel={`${filteredOrders.length} order${filteredOrders.length === 1 ? '' : 's'}`}
        actions={
          <div
            role="group"
            aria-label="Order view mode"
            className="inline-flex h-9 items-center rounded-[10px] border border-border-default bg-[var(--fintech-surface)] p-0.5"
          >
            <button
              type="button"
              onClick={() => setViewMode('grouped')}
              className={`h-full rounded-[8px] px-3 text-caption-1-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring cursor-pointer ${
                viewMode === 'grouped'
                  ? 'bg-[#111317] text-white shadow-2xs dark:bg-white dark:text-[#111317]'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              By Client
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`h-full rounded-[8px] px-3 text-caption-1-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-[#111317] text-white shadow-2xs dark:bg-white dark:text-[#111317]'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              All Orders
            </button>
          </div>
        }
      />

      <div className="flex items-center justify-between gap-2 lg:hidden">
        <PageHeading>Orders</PageHeading>
        <div
          role="group"
          aria-label="Order view mode"
          className="inline-flex h-8 items-center rounded-[10px] border border-border-default bg-[var(--fintech-surface)] p-0.5"
        >
          <button
            type="button"
            onClick={() => setViewMode('grouped')}
            className={`h-full rounded-[8px] px-2.5 text-[11.5px] font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring cursor-pointer ${
              viewMode === 'grouped'
                ? 'bg-[#111317] text-white shadow-2xs dark:bg-white dark:text-[#111317]'
                : 'text-text-secondary'
            }`}
          >
            By Client
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`h-full rounded-[8px] px-2.5 text-[11.5px] font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring cursor-pointer ${
              viewMode === 'list'
                ? 'bg-[#111317] text-white shadow-2xs dark:bg-white dark:text-[#111317]'
                : 'text-text-secondary'
            }`}
          >
            All
          </button>
        </div>
      </div>

      {/* Mobile Compact 3-Up Summary Strip */}
      <div className="grid grid-cols-3 gap-2 lg:hidden">
        <div className="rounded-2xl border border-border-default bg-[var(--fintech-surface)] px-3 py-2.5">
          <p className="text-[11px] font-medium text-text-secondary">New</p>
          <p className="font-display mt-0.5 text-[16px] font-semibold text-text-primary tabular-nums">{newCount}</p>
        </div>
        <div className="rounded-2xl border border-border-default bg-[var(--fintech-surface)] px-3 py-2.5">
          <p className="text-[11px] font-medium text-text-secondary">In Progress</p>
          <p className="font-display mt-0.5 text-[16px] font-semibold text-text-primary tabular-nums">{inProgressCount}</p>
        </div>
        <div className="rounded-2xl border border-border-default bg-[var(--fintech-surface)] px-3 py-2.5">
          <p className="text-[11px] font-medium text-text-secondary">Delivered</p>
          <p className="font-display mt-0.5 text-[16px] font-semibold text-text-primary tabular-nums">{deliveredCount}</p>
        </div>
      </div>

      {/* Desktop 4-Column Dashboard-Matched KPI Row */}
      <section className="stagger-grid hidden grid-cols-2 gap-4 xl:grid-cols-4 lg:grid">
        <div className="fintech-black-card flex flex-col justify-between rounded-2xl p-5 shadow-md">
          <div className="flex items-center justify-between text-[12px] font-medium text-white/70">
            <span>Order Volume</span>
            <span className="tabular-nums">{nonCancelledOrders.length} active</span>
          </div>
          <div className="font-display mt-2.5 text-[28px] font-semibold leading-none tracking-[-0.025em] text-white tabular-nums">
            <Money paise={filteredVolumePaise} compact animate />
          </div>
          <div>
            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
              <div
                className="anim-sweep h-full rounded-full bg-[#4ade80] transition-[width] duration-700"
                style={{ width: `${deliveredPct}%` }}
              />
            </div>
            <div className="mt-2.5 flex items-center justify-between text-[12px] text-white/65">
              <span>{customerGroups.length} client{customerGroups.length === 1 ? '' : 's'}</span>
              <span className="tabular-nums">{deliveredPct}% delivered</span>
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-border-default bg-[var(--fintech-surface)] p-5 shadow-[var(--fintech-card-shadow)]">
          <div className="flex items-center justify-between text-[12px] font-medium text-text-secondary">
            <span>New Orders</span>
            <MiniSparkline values={sparkValues} />
          </div>
          <div className="font-display mt-2.5 text-[28px] font-semibold leading-none tracking-[-0.025em] text-text-primary tabular-nums">
            <OdometerText value={String(newCount)} />
          </div>
          <div className="mt-3 flex items-center justify-between text-[12px] text-text-tertiary">
            <span>Awaiting confirmation</span>
            <StatusDot tone={newCount > 0 ? 'blue' : 'neutral'} className="text-[11.5px]">
              {newCount > 0 ? 'Review' : 'Clear'}
            </StatusDot>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-border-default bg-[var(--fintech-surface)] p-5 shadow-[var(--fintech-card-shadow)]">
          <div className="flex items-center justify-between text-[12px] font-medium text-text-secondary">
            <span>In Progress</span>
            <span className="text-[11px] text-text-tertiary">Confirmed → Dispatched</span>
          </div>
          <div className="font-display mt-2.5 text-[28px] font-semibold leading-none tracking-[-0.025em] text-text-primary tabular-nums">
            <OdometerText value={`${inProgressCount} Orders`} />
          </div>
          <div>
            <PipelineStageBar segments={pipelineSegments} className="mt-3" />
            <div className="mt-2.5 flex items-center justify-between text-[12px] text-text-tertiary">
              <span>{confirmedCount + processingCount} processing</span>
              <span className="font-semibold text-text-primary">{dispatchedCount} dispatched</span>
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-border-default bg-[var(--fintech-surface)] p-5 shadow-[var(--fintech-card-shadow)]">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[12px] font-medium text-text-secondary">Delivered</p>
              <div className="font-display mt-2.5 text-[28px] font-semibold leading-none tracking-[-0.025em] text-text-primary tabular-nums">
                <OdometerText value={String(deliveredCount)} />
              </div>
            </div>
            <CollectionDonut percent={deliveredPct} size={50} />
          </div>
          <div className="mt-3 flex items-center justify-between text-[12px] text-text-tertiary">
            <span>Completion rate</span>
            <span className="font-semibold text-status-lime-text tabular-nums">{deliveredPct}%</span>
          </div>
        </div>
      </section>

      <DesktopToolbar
        filters={filters.map((f) => ({
          key: f,
          label: f === 'ALL' ? 'All' : ORDER_STATUS_LABELS[f as OrderStatus],
        }))}
        activeFilter={statusFilter}
        onFilterChange={(f) => setStatusFilter(f)}
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search order #, company, mobile..."
        countLabel={`${filteredOrders.length} order${filteredOrders.length === 1 ? '' : 's'}`}
      />

      {loading && orders.length === 0 ? (
        <PageLoader />
      ) : ordersError && orders.length === 0 ? (
        <EmptyState
          icon={<RiErrorWarningLine className="h-6 w-6" />}
          title="Unable to load orders"
          description={ordersError.message || 'Check your connection and retry.'}
          action={<Button onClick={() => void load()}>Retry</Button>}
        />
      ) : filteredOrders.length === 0 ? (
        <EmptyState
          icon={<RiFileTextLine className="h-6 w-6" />}
          title="No matching orders"
          description={
            searchQuery.trim() || statusFilter !== 'ALL'
              ? 'Try clearing the search query or switching the status filter.'
              : 'Customer orders will appear here live as they are placed.'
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
            ) : undefined
          }
        />
      ) : (
        <>
          {/* Mobile Compact Single-Surface Orders View */}
          <div className="divide-y divide-separator-border overflow-hidden rounded-2xl border border-border-default bg-[var(--fintech-surface)] shadow-[var(--fintech-card-shadow)] lg:hidden">
            {viewMode === 'grouped'
              ? customerGroups.map((g) => {
                  const isOpen = Boolean(expandedCustomers[g.key]);
                  return (
                    <div key={g.key}>
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => toggleCustomerGroup(g.key)}
                        className={`flex w-full items-center justify-between gap-2.5 px-3.5 py-3 text-left transition-colors cursor-pointer ${
                          isOpen ? 'bg-[var(--fintech-surface-soft)]' : 'hover:bg-[var(--fintech-surface-soft)]/60'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13.5px] font-semibold text-text-primary">
                            {g.companyName}
                          </p>
                          <p className="mt-0.5 truncate text-[11px] text-text-secondary tabular-nums">
                            {g.orders.length} order{g.orders.length === 1 ? '' : 's'} · Latest{' '}
                            {formatDateShort(g.latestDate)}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="text-[13px] font-semibold text-text-primary tabular-nums">
                            <Money paise={g.totalPaise} />
                          </span>
                          <span className="flex h-6 w-6 items-center justify-center rounded-md border border-border-default bg-[var(--fintech-surface)] text-text-secondary">
                            <RiArrowDownSLine
                              className={`h-4 w-4 transition-transform duration-200 ${
                                isOpen ? 'rotate-180' : ''
                              }`}
                            />
                          </span>
                        </div>
                      </button>

                      <div className="anim-collapse" data-open={isOpen ? 'true' : 'false'}>
                        <div>
                          <div className="divide-y divide-separator-border border-t border-separator-border bg-[var(--fintech-surface)]">
                            {g.orders.map((o) => (
                              <button
                                key={o._id}
                                type="button"
                                onClick={() => openOrder(o._id)}
                                className="flex w-full items-center justify-between gap-2 py-2.5 pl-4 pr-3.5 text-left transition-colors active:bg-[var(--fintech-surface-soft)] cursor-pointer"
                              >
                                <div className="min-w-0 flex-1">
                                  <p className="doc-code truncate text-[13px] font-semibold text-text-primary">
                                    {o.orderNumber}
                                  </p>
                                  <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-text-secondary tabular-nums">
                                    <span>{formatDateShort(o.createdAt)}</span>
                                    <span>·</span>
                                    <span className="inline-flex items-center gap-1">
                                      <span className={`h-1.5 w-1.5 rounded-full ${orderStatusDotClass(o.status)}`} />
                                      {ORDER_STATUS_LABELS[o.status]}
                                    </span>
                                    <span>·</span>
                                    <span>{PAYMENT_STATUS_LABELS[o.paymentStatus]}</span>
                                  </p>
                                </div>
                                <div className="flex shrink-0 items-center gap-1.5">
                                  <span className="text-[13px] font-semibold text-text-primary tabular-nums">
                                    <Money paise={o.totalPaise} />
                                  </span>
                                  <RiArrowRightSLine className="h-4 w-4 text-text-tertiary" />
                                </div>
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              : filteredOrders.map((o) => (
                  <button
                    key={o._id}
                    type="button"
                    onClick={() => openOrder(o._id)}
                    className="flex w-full items-center justify-between gap-2 px-3.5 py-3 text-left transition-colors active:bg-[var(--fintech-surface-soft)] cursor-pointer"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13.5px] font-semibold text-text-primary">
                        {o.customerSnapshot.companyName}
                      </p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-text-secondary tabular-nums">
                        <span className="doc-code">{o.orderNumber}</span>
                        <span>·</span>
                        <span>{formatDateShort(o.createdAt)}</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1">
                          <span className={`h-1.5 w-1.5 rounded-full ${orderStatusDotClass(o.status)}`} />
                          {ORDER_STATUS_LABELS[o.status]}
                        </span>
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <span className="text-[13px] font-semibold text-text-primary tabular-nums">
                        <Money paise={o.totalPaise} />
                      </span>
                      <RiArrowRightSLine className="h-4 w-4 text-text-tertiary" />
                    </div>
                  </button>
                ))}
          </div>

          {/* Desktop Full-Width Orders Table (Matching Dashboard Table Design) */}
          <section className="hidden overflow-hidden rounded-2xl border border-border-default bg-[var(--fintech-surface)] shadow-[var(--fintech-card-shadow)] lg:block">
            <div className="flex items-center justify-between border-b border-border-default px-5 py-3.5">
              <div>
                <h2 className="text-[15px] font-semibold text-text-primary">
                  {viewMode === 'grouped' ? 'Orders by Client' : 'All Orders'}
                </h2>
                <p className="text-[12px] text-text-secondary">
                  {viewMode === 'grouped'
                    ? 'Expand a client account and click any order to view items, dispatch status, and invoice'
                    : 'Click any order row to view items, update status, record deliveries, and issue invoices'}
                </p>
              </div>
              <span className="text-caption-1-medium text-text-tertiary tabular-nums">
                {viewMode === 'grouped'
                  ? `${customerGroups.length} client${customerGroups.length === 1 ? '' : 's'}`
                  : `${filteredOrders.length} order${filteredOrders.length === 1 ? '' : 's'}`}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13.5px]">
                <thead className="border-b border-border-default bg-[var(--fintech-surface-soft)] text-[11.5px] font-semibold text-text-tertiary">
                  <tr>
                    <th className="px-5 py-3">{viewMode === 'grouped' ? 'Client / Order ID' : 'Order ID'}</th>
                    <th className="px-5 py-3">{viewMode === 'grouped' ? 'Contact / Note' : 'Customer'}</th>
                    <th className="px-5 py-3">Date</th>
                    <th className="px-5 py-3">Payment</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Amount</th>
                    <th className="w-10 px-3 py-3" aria-label="Open" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-separator-border">
                  {viewMode === 'grouped'
                    ? customerGroups.map((g) => {
                        const isOpen = Boolean(expandedCustomers[g.key]);
                        return (
                          <Fragment key={g.key}>
                            <tr
                              onClick={() => toggleCustomerGroup(g.key)}
                              className={`cursor-pointer transition-colors duration-150 ${
                                isOpen
                                  ? 'bg-[var(--fintech-surface-soft)]'
                                  : 'hover:bg-[var(--fintech-surface-soft)]/70'
                              }`}
                            >
                              <td className="px-5 py-3.5">
                                <div className="flex items-center gap-2">
                                  <RiArrowDownSLine
                                    className={`h-4 w-4 shrink-0 text-text-secondary transition-transform duration-200 ${
                                      isOpen ? 'rotate-180' : ''
                                    }`}
                                  />
                                  <span className="font-semibold text-text-primary">{g.companyName}</span>
                                </div>
                              </td>
                              <td className="px-5 py-3.5 text-[12.5px] text-text-secondary">
                                {g.customerName}
                              </td>
                              <td className="px-5 py-3.5 text-text-secondary tabular-nums whitespace-nowrap">
                                Latest {formatDateShort(g.latestDate)}
                              </td>
                              <td className="px-5 py-3.5 text-[12px] text-text-tertiary">
                                {g.orders.length} order{g.orders.length === 1 ? '' : 's'}
                              </td>
                              <td className="px-5 py-3.5 text-[12px] text-text-secondary">
                                {isOpen ? 'Expanded' : 'Click to expand'}
                              </td>
                              <td className="px-5 py-3.5 text-right font-semibold tabular-nums whitespace-nowrap">
                                <Money paise={g.totalPaise} />
                              </td>
                              <td className="px-3 py-3.5 text-right text-text-tertiary" />
                            </tr>
                            {isOpen &&
                              g.orders.map((o) => (
                                <tr
                                  key={o._id}
                                  onClick={() => openOrder(o._id)}
                                  className="cursor-pointer bg-[var(--fintech-surface)] transition-colors duration-150 hover:bg-[var(--fintech-surface-soft)]/70"
                                >
                                  <td className="doc-code py-3 pl-11 pr-5 font-semibold text-text-primary whitespace-nowrap">
                                    {o.orderNumber}
                                  </td>
                                  <td className="max-w-[240px] truncate px-5 py-3 text-[12.5px] text-text-secondary">
                                    {o.customerNotes || '—'}
                                  </td>
                                  <td className="px-5 py-3 text-text-secondary tabular-nums whitespace-nowrap">
                                    {formatDateShort(o.createdAt)}
                                  </td>
                                  <td className="px-5 py-3 whitespace-nowrap">
                                    <StatusDot tone={orderStatusTone(o.paymentStatus)} className="text-[12px]">
                                      {PAYMENT_STATUS_LABELS[o.paymentStatus]}
                                    </StatusDot>
                                  </td>
                                  <td className="px-5 py-3 whitespace-nowrap">
                                    <StatusDot tone={orderStatusTone(o.status)} className="text-[12px]">
                                      {ORDER_STATUS_LABELS[o.status]}
                                    </StatusDot>
                                  </td>
                                  <td className="px-5 py-3 text-right font-semibold tabular-nums whitespace-nowrap">
                                    <Money paise={o.totalPaise} />
                                  </td>
                                  <td className="px-3 py-3 text-right text-text-tertiary">
                                    <RiArrowRightSLine className="inline h-4 w-4" />
                                  </td>
                                </tr>
                              ))}
                          </Fragment>
                        );
                      })
                    : filteredOrders.map((o) => (
                        <tr
                          key={o._id}
                          onClick={() => openOrder(o._id)}
                          className="cursor-pointer transition-colors duration-150 hover:bg-[var(--fintech-surface-soft)]/70"
                        >
                          <td className="doc-code px-5 py-3.5 font-semibold text-text-primary whitespace-nowrap">
                            {o.orderNumber}
                          </td>
                          <td className="px-5 py-3.5">
                            <p className="font-semibold text-text-primary">
                              {o.customerSnapshot.companyName}
                            </p>
                            <p className="text-[12px] text-text-secondary">
                              {o.customerSnapshot.name}
                            </p>
                          </td>
                          <td className="px-5 py-3.5 text-text-secondary tabular-nums whitespace-nowrap">
                            {formatDateShort(o.createdAt)}
                          </td>
                          <td className="px-5 py-3.5 whitespace-nowrap">
                            <StatusDot tone={orderStatusTone(o.paymentStatus)} className="text-[12px]">
                              {PAYMENT_STATUS_LABELS[o.paymentStatus]}
                            </StatusDot>
                          </td>
                          <td className="px-5 py-3.5 whitespace-nowrap">
                            <StatusDot tone={orderStatusTone(o.status)} className="text-[12px]">
                              {ORDER_STATUS_LABELS[o.status]}
                            </StatusDot>
                          </td>
                          <td className="px-5 py-3.5 text-right font-semibold tabular-nums whitespace-nowrap">
                            <Money paise={o.totalPaise} />
                          </td>
                          <td className="px-3 py-3.5 text-right text-text-tertiary">
                            <RiArrowRightSLine className="inline h-4 w-4" />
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

/* ─── Admin Order Detail Page (Dedicated /admin/orders/:id Route) ─────────── */

export function AdminOrderDetailPage({
  orderId: propOrderId,
  onBack,
}: {
  orderId?: string;
  onBack?: () => void;
} = {}) {
  const { id: routeId } = useParams();
  const id = propOrderId ?? routeId;
  const navigate = useNavigate();
  const handleBack = onBack ?? (() => navigate('/admin/orders'));
  const { liveTick, toast } = useApp();

  const [deliveryInputs, setDeliveryInputs] = useState<
    Record<string, { dispatchedQty: string; deliveredQty: string }>
  >({});
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [internalNotesDraft, setInternalNotesDraft] = useState('');
  const [editingItems, setEditingItems] = useState(false);
  const [itemEdits, setItemEdits] = useState<
    Record<string, { orderedQty: string; unitPriceRupees: string }>
  >({});
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);
  const [cancelReasonDraft, setCancelReasonDraft] = useState('');
  const [showDeliveries, setShowDeliveries] = useState(false);
  const [showDeliveryForm, setShowDeliveryForm] = useState(false);
  const [justUpdated, setJustUpdated] = useState(false);
  const [downloadingInv, setDownloadingInv] = useState(false);
  const [viewingInvoiceId, setViewingInvoiceId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const {
    data: detail,
    loading,
    error,
    refetch: reloadOrder,
  } = useCachedQuery<OrderDetailPayload>(
    id ? `admin:order:${id}` : null,
    () => apiRequest<OrderDetailPayload>(`/api/v1/orders/${id}`),
    {
      refreshToken: liveTick,
      onError: (err) => toast(err.message, 'error'),
    },
  );

  const seedItemEditsFromDetail = useCallback((resp: OrderDetailPayload) => {
    const nextEdits: Record<string, { orderedQty: string; unitPriceRupees: string }> = {};
    for (const i of resp.items) {
      nextEdits[i._id] = {
        orderedQty: String(i.orderedQty),
        unitPriceRupees: paiseToRupees(i.unitPricePaise).toFixed(2),
      };
    }
    setItemEdits(nextEdits);
  }, []);

  useEffect(() => {
    if (!detail) return;
    setInternalNotesDraft(detail.order.internalNotes ?? '');
    setDeliveryInputs((prev) => {
      const map: Record<string, { dispatchedQty: string; deliveredQty: string }> = {};
      detail.items.forEach((i) => {
        map[i._id] = prev[i._id] ?? { dispatchedQty: '0', deliveredQty: '0' };
      });
      return map;
    });
    if (!editingItems) {
      seedItemEditsFromDetail(detail);
    }
  }, [detail, editingItems, seedItemEditsFromDetail]);

  const flashUpdated = useCallback(() => {
    setJustUpdated(true);
    setTimeout(() => setJustUpdated(false), 900);
  }, []);

  const syncOrderCaches = useCallback(async () => {
    invalidateCache('admin:orders:');
    invalidateCache('admin:dashboard');
    invalidateCache('admin:payments:');
    invalidateCache('admin:customers:');
    if (id) invalidateCache(`admin:order:${id}`);
    await reloadOrder();
  }, [id, reloadOrder]);

  const changeStatus = async (status: OrderStatus, cancelReason?: string) => {
    if (!detail) return;
    setBusy(true);
    try {
      await apiRequest(`/api/v1/orders/${detail.order._id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status,
          ...(cancelReason !== undefined ? { cancelReason } : {}),
        }),
      });
      setCancelConfirmOpen(false);
      setCancelReasonDraft('');
      toast(`Order updated to ${ORDER_STATUS_LABELS[status]}`, 'success');
      flashUpdated();
      await syncOrderCaches();
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const saveInternalNotes = async () => {
    if (!detail) return;
    setBusy(true);
    try {
      await apiRequest(`/api/v1/orders/${detail.order._id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: detail.order.status,
          internalNotes: internalNotesDraft.trim(),
        }),
      });
      toast('Internal notes saved', 'success');
      flashUpdated();
      await syncOrderCaches();
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const parsedItemEdits = useMemo(() => {
    if (!detail) return { valid: false, lines: [], subtotalPaise: 0, error: '' };
    const lines: Array<{
      orderItemId: string;
      orderedQty: number;
      unitPricePaise: number;
      lineTotalPaise: number;
    }> = [];
    let subtotalPaise = 0;

    for (const item of detail.items) {
      const draft = itemEdits[item._id];
      const qty = Number(draft?.orderedQty ?? item.orderedQty);
      const priceRupees = Number(draft?.unitPriceRupees ?? paiseToRupees(item.unitPricePaise));

      if (!Number.isFinite(qty) || qty <= 0) {
        return {
          valid: false,
          lines: [],
          subtotalPaise: 0,
          error: `Quantity for ${item.productSnapshot.name} must be greater than 0`,
        };
      }
      const minAllowed = Math.max(item.dispatchedQty, item.deliveredQty);
      if (qty < minAllowed) {
        return {
          valid: false,
          lines: [],
          subtotalPaise: 0,
          error: `${item.productSnapshot.name} quantity cannot be less than ${minAllowed} (already dispatched/delivered)`,
        };
      }
      if (!Number.isFinite(priceRupees) || priceRupees < 0) {
        return {
          valid: false,
          lines: [],
          subtotalPaise: 0,
          error: `Price for ${item.productSnapshot.name} cannot be negative`,
        };
      }
      const unitPricePaise = rupeesToPaise(priceRupees);
      const lineTotalPaise = calcLineTotalPaise(unitPricePaise, qty);
      subtotalPaise += lineTotalPaise;
      lines.push({ orderItemId: item._id, orderedQty: qty, unitPricePaise, lineTotalPaise });
    }

    return { valid: true, lines, subtotalPaise, error: '' };
  }, [detail, itemEdits]);

  const saveOrderItems = async () => {
    if (!detail) return;
    if (!parsedItemEdits.valid) {
      toast(parsedItemEdits.error || 'Check item quantities and prices', 'error');
      return;
    }
    setBusy(true);
    try {
      await apiRequest(`/api/v1/orders/${detail.order._id}/items`, {
        method: 'PATCH',
        body: JSON.stringify({
          items: parsedItemEdits.lines.map((l) => ({
            orderItemId: l.orderItemId,
            orderedQty: l.orderedQty,
            unitPricePaise: l.unitPricePaise,
          })),
          internalNotes: internalNotesDraft.trim(),
        }),
      });
      setEditingItems(false);
      toast('Order items & totals updated', 'success');
      flashUpdated();
      await syncOrderCaches();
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
        dispatchedQty: Math.max(0, Number(v.dispatchedQty) || 0),
        deliveredQty: Math.max(0, Number(v.deliveredQty) || 0),
      }))
      .filter((i) => i.dispatchedQty > 0 || i.deliveredQty > 0);
    if (items.length === 0) {
      toast('Enter dispatched or delivered quantity first', 'error');
      return;
    }
    for (const entry of items) {
      const target = detail.items.find((it) => it._id === entry.orderItemId);
      if (!target) continue;
      const maxDispatch = Math.max(0, target.orderedQty - target.dispatchedQty);
      if (entry.dispatchedQty > maxDispatch) {
        toast(`Max dispatchable qty for ${target.productSnapshot.name} is ${maxDispatch}`, 'error');
        return;
      }
      if (entry.deliveredQty > target.remainingQty) {
        toast(`Max deliverable qty for ${target.productSnapshot.name} is ${target.remainingQty}`, 'error');
        return;
      }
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
      setDeliveryNotes('');
      setShowDeliveryForm(false);
      const resetMap: Record<string, { dispatchedQty: string; deliveredQty: string }> = {};
      detail.items.forEach((i) => {
        resetMap[i._id] = { dispatchedQty: '0', deliveredQty: '0' };
      });
      setDeliveryInputs(resetMap);
      toast('Delivery recorded', 'success');
      flashUpdated();
      await syncOrderCaches();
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
      flashUpdated();
      await syncOrderCaches();
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const transitionActionLabel = (next: OrderStatus): string => {
    switch (next) {
      case 'CONFIRMED':
        return 'Confirm Order';
      case 'PROCESSING':
        return 'Start Processing';
      case 'DISPATCHED':
        return 'Mark Dispatched';
      case 'DELIVERED':
        return 'Mark Delivered';
      case 'CANCELLED':
        return 'Cancel Order';
      default:
        return `Mark ${ORDER_STATUS_LABELS[next]}`;
    }
  };

  if (loading && !detail) return <PageLoader />;
  if (!detail) {
    return (
      <div className="space-y-4">
        <Button
          size="sm"
          variant="secondary"
          className="h-9 w-9 px-0"
          aria-label="Back to orders"
          onClick={handleBack}
        >
          <RiArrowLeftLine className="h-4 w-4" />
        </Button>
        <EmptyState
          icon={<RiErrorWarningLine className="h-6 w-6" />}
          title="Unable to load order"
          description={error?.message || 'Check your connection or return to all orders.'}
          action={
            <div className="flex items-center gap-2">
              <Button onClick={() => void reloadOrder()}>Retry</Button>
              <Button variant="secondary" onClick={handleBack}>
                All Orders
              </Button>
            </div>
          }
        />
      </div>
    );
  }

  const transitions = ORDER_STATUS_TRANSITIONS[detail.order.status] ?? [];
  const canEditItems =
    !detail.invoice &&
    detail.order.status !== 'DELIVERED' &&
    detail.order.status !== 'CANCELLED';
  const canRecordPartialDelivery =
    ['CONFIRMED', 'PROCESSING', 'READY_FOR_DISPATCH', 'DISPATCHED', 'PARTIALLY_DELIVERED'].includes(
      detail.order.status,
    ) && detail.items.some((i) => i.remainingQty > 0);
  const hasDeliveryInput = Object.values(deliveryInputs).some(
    (v) => (Number(v.dispatchedQty) || 0) > 0 || (Number(v.deliveredQty) || 0) > 0,
  );
  const notesChanged = internalNotesDraft.trim() !== (detail.order.internalNotes ?? '').trim();
  const totalOrdered = detail.items.reduce((s, i) => s + i.orderedQty, 0);

  return (
    <div className="stagger-page w-full space-y-4 lg:space-y-5">
      <DesktopPageHeader
        icon={<RiFileList3Line className="h-5 w-5" />}
        title={detail.order.orderNumber}
        countLabel={`${detail.order.customerSnapshot.companyName} · ${totalOrdered} ordered · ${ORDER_STATUS_LABELS[detail.order.status]}`}
        actions={
          <Button variant="secondary" onClick={handleBack}>
            <RiArrowLeftLine className="h-4 w-4" /> {onBack ? 'Back' : 'All Orders'}
          </Button>
        }
      />

      <div className="flex items-center justify-between gap-2 lg:hidden">
        <Button
          size="sm"
          variant="secondary"
          className="h-9 w-9 px-0"
          aria-label="Back to orders"
          onClick={handleBack}
        >
          <RiArrowLeftLine className="h-4 w-4" />
        </Button>
        <PageHeading>Order Details</PageHeading>
        <div className="w-9" />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start lg:gap-5">
        {/* Left Column: Status, Customer Summary, Invoice & Notes */}
        <div className="space-y-4 lg:col-span-5">
          <Card className={`space-y-4 ${justUpdated ? 'anim-success-pulse' : ''}`}>
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-caption-1-regular text-text-secondary">Order ID</p>
                <CopyCode code={detail.order.orderNumber} />
              </div>
              <StatusDot
                key={detail.order.status}
                tone={orderStatusTone(detail.order.status)}
                pulse={!['DELIVERED', 'CANCELLED'].includes(detail.order.status)}
                className="anim-status-pop text-caption-1-semibold"
              >
                {ORDER_STATUS_LABELS[detail.order.status]}
              </StatusDot>
            </div>

            <OrderStepper status={detail.order.status} cancelReason={detail.order.cancelReason} />

            {transitions.length > 0 && (
              <div className="flex flex-wrap gap-2 border-t border-separator-border pt-3.5">
                {transitions.map((next, idx) => {
                  const isCancel = next === 'CANCELLED';
                  const canCancel = !isCancel || !detail.invoice;
                  const isPrimary = !isCancel && idx === 0;
                  return (
                    <Button
                      key={next}
                      size="sm"
                      wrap
                      className="min-h-[36px] flex-1 basis-[128px]"
                      variant={isCancel ? 'danger' : isPrimary ? 'primary' : 'secondary'}
                      disabled={busy || !canCancel}
                      loading={busy}
                      onClick={() => {
                        if (isCancel) {
                          setCancelReasonDraft('');
                          setCancelConfirmOpen(true);
                        } else {
                          void changeStatus(next);
                        }
                      }}
                    >
                      {transitionActionLabel(next)}
                    </Button>
                  );
                })}
              </div>
            )}
          </Card>

          {(detail.invoice || detail.order.status !== 'CANCELLED') && (
            <div>
              {detail.invoice ? (
                <div className="grid grid-cols-2 gap-2.5">
                  <Button
                    size="lg"
                    variant="secondary"
                    className="w-full"
                    onClick={() => setViewingInvoiceId(detail.invoice!._id)}
                  >
                    <RiEyeLine className="h-4 w-4" /> View Invoice
                  </Button>
                  <Button
                    size="lg"
                    className="w-full"
                    loading={downloadingInv}
                    onClick={() => {
                      const inv = detail.invoice!;
                      setDownloadingInv(true);
                      void downloadAuthorizedFile(
                        `/api/v1/finance/invoices/${inv._id}/pdf`,
                        `${inv.invoiceNumber}.pdf`,
                      )
                        .catch((err) =>
                          toast((err as Error).message || 'Could not download invoice PDF', 'error'),
                        )
                        .finally(() => setDownloadingInv(false));
                    }}
                  >
                    <RiDownloadLine className="h-4 w-4" /> Download PDF
                  </Button>
                </div>
              ) : (
                <Button
                  size="lg"
                  className="w-full"
                  loading={busy}
                  disabled={editingItems}
                  onClick={generateInvoice}
                >
                  <RiFileTextLine className="h-4 w-4" />
                  {editingItems ? 'Save item edits before invoicing' : 'Generate Invoice (Add to Ledger)'}
                </Button>
              )}
            </div>
          )}

          <Card>
            <div className="mb-2.5 flex items-center gap-2 px-1 text-caption-1-medium text-text-secondary">
              <RiFileList3Line className="h-4 w-4" />
              <span>Customer &amp; Billing</span>
            </div>
            <div className="divide-y divide-separator-border rounded-xl bg-[var(--fintech-surface-soft)] px-4 text-body-regular">
              <div className="flex items-center justify-between gap-3 py-3">
                <span className="text-text-secondary">Company</span>
                <span className="text-right font-medium text-text-primary">
                  {detail.order.customerSnapshot.companyName}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 py-3">
                <span className="text-text-secondary">Customer</span>
                <span className="text-right font-medium text-text-primary">
                  {detail.order.customerSnapshot.name}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 py-3">
                <span className="text-text-secondary">Mobile</span>
                <span className="doc-code text-right font-medium text-text-primary">
                  {detail.order.customerSnapshot.mobile}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 py-3">
                <span className="text-text-secondary">Placed On</span>
                <span className="text-right font-medium text-text-primary tabular-nums">
                  {formatDateShort(detail.order.createdAt)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 py-3">
                <span className="text-text-secondary">Payment</span>
                <StatusDot tone={orderStatusTone(detail.order.paymentStatus)} className="text-caption-1-semibold">
                  {PAYMENT_STATUS_LABELS[detail.order.paymentStatus]}
                </StatusDot>
              </div>
              {detail.order.gstPaise > 0 && (
                <>
                  <div className="flex items-center justify-between gap-3 py-3">
                    <span className="text-text-secondary">Subtotal</span>
                    <span className="font-medium text-text-primary tabular-nums">
                      <Money paise={detail.order.subtotalPaise} />
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 py-3">
                    <span className="text-text-secondary">GST</span>
                    <span className="font-medium text-text-primary tabular-nums">
                      <Money paise={detail.order.gstPaise} />
                    </span>
                  </div>
                </>
              )}
              <div className="flex items-center justify-between gap-3 py-3">
                <span className="text-text-secondary">Order Total</span>
                <span className="font-bold text-text-primary tabular-nums">
                  <Money paise={detail.order.totalPaise} />
                </span>
              </div>
              {detail.order.customerNotes && (
                <div className="space-y-1 py-3">
                  <span className="block text-caption-1-medium text-text-secondary">Customer Note</span>
                  <p className="break-words text-body-2-medium text-text-primary">
                    {detail.order.customerNotes}
                  </p>
                </div>
              )}
            </div>
          </Card>

          <Card className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-caption-1-semibold text-text-secondary">
                <RiStickyNoteLine className="h-4 w-4" /> Internal Notes (Admin only)
              </span>
              {notesChanged && (
                <Button size="sm" loading={busy} onClick={() => void saveInternalNotes()}>
                  Save Note
                </Button>
              )}
            </div>
            <Textarea
              className="min-h-[68px]"
              placeholder="Add dispatch instructions, internal remarks, or packing notes..."
              value={internalNotesDraft}
              onChange={(e) => setInternalNotesDraft(e.target.value)}
            />
          </Card>
        </div>

        {/* Right Column: Items, Pre-Invoice Edits & Delivery */}
        <div className="space-y-4 lg:col-span-7">
          <Card className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <p className="flex items-center gap-1.5 text-caption-1-medium text-text-secondary">
                <RiTruckLine className="h-4 w-4" />
                <span>Order Items ({detail.items.length})</span>
              </p>
              <div className="flex items-center gap-2">
                {canRecordPartialDelivery && !editingItems && (
                  <Button
                    size="sm"
                    variant={showDeliveryForm ? 'primary' : 'secondary'}
                    onClick={() => setShowDeliveryForm((v) => !v)}
                  >
                    {showDeliveryForm ? 'Hide Partial' : 'Partial Delivery'}
                  </Button>
                )}
                {canEditItems && !editingItems && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      seedItemEditsFromDetail(detail);
                      setShowDeliveryForm(false);
                      setEditingItems(true);
                    }}
                  >
                    <RiEditLine className="h-3.5 w-3.5" /> Edit Qty / Price
                  </Button>
                )}
                {editingItems && (
                  <>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={busy}
                      onClick={() => {
                        seedItemEditsFromDetail(detail);
                        setEditingItems(false);
                      }}
                    >
                      <RiCloseLine className="h-3.5 w-3.5" /> Cancel
                    </Button>
                    <Button
                      size="sm"
                      loading={busy}
                      disabled={!parsedItemEdits.valid}
                      onClick={() => void saveOrderItems()}
                    >
                      <RiCheckLine className="h-3.5 w-3.5" /> Save
                    </Button>
                  </>
                )}
              </div>
            </div>

            {editingItems && (
              <div className="anim-status-pop rounded-xl border border-border-default bg-[var(--fintech-surface-soft)] px-3.5 py-2.5 text-caption-1-medium">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-text-secondary">
                    Editing pre-invoice quantities &amp; wholesale rates
                  </span>
                  <span className="font-bold text-text-primary tabular-nums">
                    New Subtotal: <Money paise={parsedItemEdits.subtotalPaise} />
                  </span>
                </div>
                {!parsedItemEdits.valid && parsedItemEdits.error && (
                  <p className="mt-1 text-status-rose-text">{parsedItemEdits.error}</p>
                )}
              </div>
            )}

            <div className="space-y-2.5">
              {detail.items.map((item) => {
                const draft = itemEdits[item._id];
                const draftQty = Number(draft?.orderedQty ?? item.orderedQty);
                const draftPriceRupees = Number(
                  draft?.unitPriceRupees ?? paiseToRupees(item.unitPricePaise),
                );
                const previewUnitPaise =
                  Number.isFinite(draftPriceRupees) && draftPriceRupees >= 0
                    ? rupeesToPaise(draftPriceRupees)
                    : item.unitPricePaise;
                const previewLineTotal =
                  Number.isFinite(draftQty) && draftQty > 0
                    ? calcLineTotalPaise(previewUnitPaise, draftQty)
                    : 0;
                const maxDispatch = Math.max(0, item.orderedQty - item.dispatchedQty);
                const minEditableQty = Math.max(1, item.dispatchedQty, item.deliveredQty);

                return (
                  <div
                    key={item._id}
                    className="rounded-2xl border border-border-default bg-[var(--fintech-surface-soft)] p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="min-w-0 flex-1">
                        <p className="break-words text-body-semibold text-text-primary">
                          {item.productSnapshot.name}
                          {item.productSnapshot.variantLabel ? ` (${item.productSnapshot.variantLabel})` : ''}
                        </p>
                        <p className="mt-0.5 text-[11.5px] text-text-secondary tabular-nums">
                          {editingItems ? draftQty || 0 : item.orderedQty} {item.productSnapshot.unit} ×{' '}
                          <Money paise={editingItems ? previewUnitPaise : item.unitPricePaise} />
                          {item.productSnapshot.sku ? ` · ${item.productSnapshot.sku}` : ''}
                        </p>
                      </div>
                      <p className="shrink-0 text-body-semibold text-text-primary tabular-nums">
                        <Money paise={editingItems ? previewLineTotal : item.lineTotalPaise} />
                      </p>
                    </div>

                    {editingItems ? (
                      <div className="mt-2.5 grid grid-cols-2 gap-2.5">
                        <Input
                          label={`Qty (${item.productSnapshot.unit})`}
                          type="number"
                          min={minEditableQty}
                          step="any"
                          className="min-h-[38px] bg-[var(--fintech-surface)]"
                          value={draft?.orderedQty ?? String(item.orderedQty)}
                          onChange={(e) =>
                            setItemEdits((prev) => ({
                              ...prev,
                              [item._id]: {
                                orderedQty: e.target.value,
                                unitPriceRupees:
                                  prev[item._id]?.unitPriceRupees ??
                                  paiseToRupees(item.unitPricePaise).toFixed(2),
                              },
                            }))
                          }
                        />
                        <Input
                          label="Unit Price (₹)"
                          type="number"
                          min={0}
                          step="0.01"
                          className="min-h-[38px] bg-[var(--fintech-surface)]"
                          value={
                            draft?.unitPriceRupees ?? paiseToRupees(item.unitPricePaise).toFixed(2)
                          }
                          onChange={(e) =>
                            setItemEdits((prev) => ({
                              ...prev,
                              [item._id]: {
                                orderedQty: prev[item._id]?.orderedQty ?? String(item.orderedQty),
                                unitPriceRupees: e.target.value,
                              },
                            }))
                          }
                        />
                      </div>
                    ) : (
                      <>
                        <div className="mt-2.5 grid grid-cols-4 gap-1 rounded-[10px] border border-border-default bg-[var(--fintech-surface)] px-2 py-2 text-center tabular-nums">
                          <div>
                            <p className="text-[10.5px] font-medium text-text-tertiary">Ordered</p>
                            <p className="mt-0.5 text-[13px] font-bold text-text-primary">
                              {item.orderedQty}
                            </p>
                          </div>
                          <div>
                            <p className="text-[10.5px] font-medium text-text-tertiary">Sent</p>
                            <p className="mt-0.5 text-[13px] font-bold text-text-primary">
                              {item.dispatchedQty}
                            </p>
                          </div>
                          <div>
                            <p className="text-[10.5px] font-medium text-text-tertiary">Delivered</p>
                            <p className="mt-0.5 text-[13px] font-bold text-text-primary">
                              {item.deliveredQty}
                            </p>
                          </div>
                          <div>
                            <p className="text-[10.5px] font-medium text-text-tertiary">Left</p>
                            <p className="mt-0.5 text-[13px] font-bold text-text-primary">
                              {item.remainingQty}
                            </p>
                          </div>
                        </div>

                        {showDeliveryForm && canRecordPartialDelivery && item.remainingQty > 0 && (
                          <div className="mt-2.5 grid grid-cols-2 gap-2.5">
                            <Input
                              label={maxDispatch > 0 ? `Dispatch (max ${maxDispatch})` : 'Dispatched'}
                              type="number"
                              min={0}
                              max={maxDispatch}
                              disabled={maxDispatch === 0}
                              className="min-h-[38px] bg-[var(--fintech-surface)]"
                              value={deliveryInputs[item._id]?.dispatchedQty ?? '0'}
                              onChange={(e) => {
                                const raw = e.target.value;
                                const num = Math.min(maxDispatch, Math.max(0, Number(raw) || 0));
                                setDeliveryInputs((prev) => ({
                                  ...prev,
                                  [item._id]: {
                                    dispatchedQty: raw === '' ? '' : String(num),
                                    deliveredQty: prev[item._id]?.deliveredQty ?? '0',
                                  },
                                }));
                              }}
                            />
                            <Input
                              label={`Deliver (max ${item.remainingQty})`}
                              type="number"
                              min={0}
                              max={item.remainingQty}
                              className="min-h-[38px] bg-[var(--fintech-surface)]"
                              value={deliveryInputs[item._id]?.deliveredQty ?? '0'}
                              onChange={(e) => {
                                const raw = e.target.value;
                                const num = Math.min(
                                  item.remainingQty,
                                  Math.max(0, Number(raw) || 0),
                                );
                                setDeliveryInputs((prev) => ({
                                  ...prev,
                                  [item._id]: {
                                    dispatchedQty: prev[item._id]?.dispatchedQty ?? '0',
                                    deliveredQty: raw === '' ? '' : String(num),
                                  },
                                }));
                              }}
                            />
                          </div>
                        )}
                      </>
                    )}
                  </div>
                );
              })}
            </div>

            {showDeliveryForm && canRecordPartialDelivery && !editingItems && (
              <div className="space-y-2.5 rounded-2xl border border-border-default bg-[var(--fintech-surface-soft)] p-3.5">
                <Textarea
                  className="min-h-[54px] bg-[var(--fintech-surface)] py-2"
                  placeholder="Delivery notes (vehicle #, driver, etc.)"
                  value={deliveryNotes}
                  onChange={(e) => setDeliveryNotes(e.target.value)}
                />
                <Button
                  variant={hasDeliveryInput ? 'primary' : 'secondary'}
                  className="w-full"
                  loading={busy}
                  onClick={recordDelivery}
                >
                  Save Partial Delivery
                </Button>
              </div>
            )}

            {detail.deliveries.length > 0 && (
              <div className="rounded-2xl border border-border-default bg-[var(--fintech-surface-soft)]">
                <button
                  type="button"
                  aria-expanded={showDeliveries}
                  onClick={() => setShowDeliveries((v) => !v)}
                  className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-caption-1-semibold text-text-primary cursor-pointer"
                >
                  <span className="flex items-center gap-1.5">
                    <RiHistoryLine className="h-3.5 w-3.5 text-text-secondary" />
                    Delivery Log ({detail.deliveries.length})
                  </span>
                  <RiArrowDownSLine
                    className={`h-4 w-4 text-text-secondary transition-transform duration-200 ${
                      showDeliveries ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                <div className="anim-collapse" data-open={showDeliveries ? 'true' : 'false'}>
                  <div>
                    <div className="divide-y divide-separator-border border-t border-separator-border px-3.5">
                      {detail.deliveries.map((del) => (
                        <div key={del._id} className="space-y-1 py-2.5 text-caption-1-regular">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-text-primary tabular-nums">
                              {formatDateShort(del.deliveryDate)}
                            </span>
                            {del.notes && (
                              <span className="truncate text-text-secondary">{del.notes}</span>
                            )}
                          </div>
                          <div className="space-y-0.5 text-[11.5px] text-text-secondary tabular-nums">
                            {del.items.map((di, idx) => (
                              <p key={`${di.orderItemId}-${idx}`}>
                                {di.productName}:{' '}
                                {di.dispatchedQty > 0 ? `+${di.dispatchedQty} sent` : ''}
                                {di.dispatchedQty > 0 && di.deliveredQty > 0 ? ' · ' : ''}
                                {di.deliveredQty > 0 ? `+${di.deliveredQty} delivered` : ''}
                              </p>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* Admin Cancel Confirmation Sheet */}
      <Sheet
        open={cancelConfirmOpen}
        onClose={() => !busy && setCancelConfirmOpen(false)}
        title={`Cancel ${detail.order.orderNumber}`}
        footer={
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              onClick={() => setCancelConfirmOpen(false)}
            >
              Keep Order
            </Button>
            <Button
              type="button"
              variant="danger"
              loading={busy}
              onClick={() => void changeStatus('CANCELLED', cancelReasonDraft.trim())}
            >
              Confirm Cancel
            </Button>
          </div>
        }
      >
        <div className="space-y-3">
          <p className="text-body-2-regular leading-relaxed text-text-secondary">
            Cancel order{' '}
            <strong className="font-semibold text-text-primary">
              {detail.order.orderNumber}
            </strong>{' '}
            for {detail.order.customerSnapshot.companyName}? The customer will be notified
            immediately.
          </p>
          <Textarea
            label="Cancellation Reason (optional)"
            placeholder="Stock unavailable, customer requested change, etc."
            value={cancelReasonDraft}
            onChange={(e) => setCancelReasonDraft(e.target.value)}
          />
        </div>
      </Sheet>

      <InvoiceViewSheet
        invoiceId={viewingInvoiceId}
        fallback={
          detail.invoice
            ? {
                invoiceNumber: detail.invoice.invoiceNumber,
                orderNumber: detail.order.orderNumber,
                status: detail.invoice.status,
                paymentStatus: detail.order.paymentStatus,
                issuedAt: detail.invoice.issuedAt,
                subtotalPaise: detail.order.subtotalPaise,
                gstPaise: detail.order.gstPaise,
                totalPaise: detail.invoice.grandTotalPaise || detail.order.totalPaise,
                outstandingPaise: detail.invoice.outstandingPaise,
                customerSnapshot: detail.order.customerSnapshot,
                items: detail.items,
              }
            : undefined
        }
        onClose={() => setViewingInvoiceId(null)}
      />
    </div>
  );
}
