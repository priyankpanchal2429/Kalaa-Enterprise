import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useCachedQuery } from '@/hooks/use-cached-query';
import { DesktopToolbar } from '@/components/DesktopToolbar';
import {
  RiAddLine,
  RiArrowDownSLine,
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
import { InvoiceViewSheet } from '@/components/InvoiceViewSheet';
import {
  CollectionDonut,
  MiniSparkline,
  OdometerPercent,
  PipelineStageBar,
} from '@/components/VisualAids';
import {
  ORDER_STATUS_LABELS,
  ORDER_STATUS_TRANSITIONS,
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
  StepProgress,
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
  totalPaise: number;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  createdAt: string;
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
  const [hideBalance, setHideBalance] = useState(false);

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
            <Button variant="secondary" onClick={() => navigate('/admin/orders')}>
              Orders
            </Button>
            <Button onClick={() => navigate('/admin/payments')}>
              <RiAddLine className="h-4 w-4" /> Record Payment
            </Button>
          </>
        }
      />

      {/* MOBILE ADMIN HOME */}
      <div className="stagger-page space-y-3.5 lg:hidden">
        {/* Hero Outstanding Card */}
        <div className="fintech-black-card rounded-[20px] p-4 shadow-md sm:rounded-[22px] sm:p-5">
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
              className="flex h-8 w-8 items-center justify-center rounded-full text-white/70 transition-opacity hover:text-white cursor-pointer"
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
            <button
              type="button"
              onClick={() => navigate('/admin/payments')}
              className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-[10px] bg-white px-3 text-[12.5px] font-semibold text-[#111318] transition-opacity hover:opacity-90 cursor-pointer"
            >
              <RiAddLine className="h-4 w-4 shrink-0" />
              Record Payment
            </button>
            <button
              type="button"
              onClick={() => navigate('/admin/orders')}
              className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-[10px] bg-white/15 px-3 text-[12.5px] font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/25 cursor-pointer"
            >
              <RiFileList3Line className="h-4 w-4 shrink-0" />
              View Orders
            </button>
          </div>
        </div>

        {/* Visual 2-Up Strip */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => navigate('/admin/payments')}
            className="flex flex-col justify-between rounded-2xl border border-border-default bg-[var(--fintech-surface)] p-3.5 text-left shadow-[var(--fintech-card-shadow)] cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[11.5px] font-medium text-text-secondary">Collection</p>
                <p className="font-display mt-1 text-[22px] font-semibold leading-none text-text-primary tabular-nums">
                  <OdometerPercent value={collectionPct} />
                </p>
              </div>
              <CollectionDonut percent={collectionPct} size={42} />
            </div>
            <p className="mt-2.5 text-[11px] text-text-tertiary">Synced with ledger</p>
          </button>

          <button
            type="button"
            onClick={() => navigate('/admin/orders')}
            className="flex flex-col justify-between rounded-2xl border border-border-default bg-[var(--fintech-surface)] p-3.5 text-left shadow-[var(--fintech-card-shadow)] cursor-pointer"
          >
            <div>
              <p className="text-[11.5px] font-medium text-text-secondary">Pipeline</p>
              <p className="font-display mt-1 text-[22px] font-semibold leading-none text-text-primary tabular-nums">
                <OdometerText value={`${stats.newOrders + stats.processingOrders} Active`} />
              </p>
            </div>
            <div>
              <PipelineStageBar segments={pipelineSegments} className="mt-2.5" />
              <p className="mt-2 text-[11px] text-text-tertiary">
                {stats.newOrders} new · {stats.deliveredOrders} delivered
              </p>
            </div>
          </button>
        </div>

        {/* Visual Sparkline + Attention Queue */}
        <div className="space-y-2.5 rounded-2xl border border-border-default bg-[var(--fintech-surface)] p-3.5 shadow-[var(--fintech-card-shadow)]">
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
              onClick={() => navigate('/admin/customers')}
              className="flex w-full items-center justify-between rounded-xl bg-[var(--fintech-surface-soft)] px-3 py-2 text-left cursor-pointer"
            >
              <span className="text-[12px] font-semibold text-text-primary">
                {stats.pendingApprovals} Pending Client Signups
              </span>
              <StatusDot tone={stats.pendingApprovals > 0 ? 'orange' : 'green'} className="text-[11.5px]">
                {stats.pendingApprovals > 0 ? 'Review' : 'Clear'}
              </StatusDot>
            </button>
          </div>
        </div>

        {/* Mobile Recent Orders */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between px-0.5">
            <h2 className="text-[15.5px] font-semibold text-text-primary">Recent Orders</h2>
            <button
              type="button"
              onClick={() => navigate('/admin/orders')}
              className="text-[12.5px] font-semibold text-text-secondary hover:text-text-primary cursor-pointer"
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
                  onClick={() => navigate(`/admin/orders/${order._id}`)}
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
            onClick={() => navigate('/admin/orders')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                navigate('/admin/orders');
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
            onClick={() => navigate('/admin/payments')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                navigate('/admin/payments');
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
            onClick={() => navigate('/admin/orders')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                navigate('/admin/orders');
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
                  onClick={() => navigate('/admin/customers')}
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
                  onClick={() => navigate('/admin/orders')}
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
                  onClick={() => navigate('/admin/payments')}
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
            <button
              type="button"
              onClick={() => navigate('/admin/orders')}
              className="inline-flex items-center gap-1 rounded-[10px] border border-border-default bg-[var(--fintech-surface-soft)] px-3 py-1.5 text-[12.5px] font-medium text-text-primary transition-opacity hover:opacity-85 cursor-pointer"
            >
              View all orders <RiArrowRightSLine className="h-3.5 w-3.5" />
            </button>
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
                      onClick={() => navigate(`/admin/orders/${order._id}`)}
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
    </div>
  );
}

/* ─── Admin Orders + Delivery + Invoice ───────────────────────────────────── */

export function AdminOrdersPage() {
  const { id: routeOrderId } = useParams();
  const navigate = useNavigate();
  const { liveTick, toast } = useApp();
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'grouped' | 'list'>('grouped');
  const [expandedCustomers, setExpandedCustomers] = useState<Record<string, boolean>>({});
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
  const [inspectorStep, setInspectorStep] = useState(0);
  const [detailLoading, setDetailLoading] = useState(false);
  const [downloadingInv, setDownloadingInv] = useState(false);
  const [viewingInvoiceId, setViewingInvoiceId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const latestOrderReqRef = useRef(0);

  const params = statusFilter !== 'ALL' ? `?status=${statusFilter}` : '';
  const {
    data: orders = [],
    loading,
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
  const filteredOrders = normalizedQuery
    ? orders.filter(
        (o) =>
          o.orderNumber.toLowerCase().includes(normalizedQuery) ||
          o.customerSnapshot.companyName.toLowerCase().includes(normalizedQuery) ||
          o.customerSnapshot.name.toLowerCase().includes(normalizedQuery) ||
          o.customerSnapshot.mobile.toLowerCase().includes(normalizedQuery) ||
          o.customerSnapshot.customerCode.toLowerCase().includes(normalizedQuery),
      )
    : orders;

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

  const newCount = orders.filter((o) => o.status === 'NEW_ORDER').length;
  const dispatchCount = orders.filter((o) =>
    ['CONFIRMED', 'PROCESSING', 'READY_FOR_DISPATCH', 'DISPATCHED', 'PARTIALLY_DELIVERED'].includes(o.status),
  ).length;
  const deliveredCount = orders.filter((o) => o.status === 'DELIVERED').length;

  const openOrder = useCallback(
    async (id: string) => {
      const reqId = ++latestOrderReqRef.current;
      setDetailLoading(true);
      try {
        const resp = await apiRequest<typeof detail>(`/api/v1/orders/${id}`);
        if (reqId !== latestOrderReqRef.current) return;
        setDetail(resp);
        setInspectorStep(0);
        const map: Record<string, { dispatchedQty: number; deliveredQty: number }> = {};
        resp?.items.forEach((i) => {
          map[i._id] = { dispatchedQty: 0, deliveredQty: 0 };
        });
        setDeliveryInputs(map);
        setDeliveryNotes('');
      } catch (err) {
        if (reqId === latestOrderReqRef.current) {
          toast((err as Error).message || 'Unable to load order details', 'error');
        }
      } finally {
        if (reqId === latestOrderReqRef.current) {
          setDetailLoading(false);
        }
      }
    },
    [toast],
  );

  useEffect(() => {
    if (routeOrderId) {
      void openOrder(routeOrderId);
    }
  }, [routeOrderId, openOrder]);

  useEffect(() => {
    if (
      !routeOrderId &&
      typeof window !== 'undefined' &&
      window.innerWidth >= 1024 &&
      !detail &&
      filteredOrders[0]
    ) {
      void openOrder(filteredOrders[0]._id);
    }
  }, [routeOrderId, detail, filteredOrders, openOrder]);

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

  const renderInspectorContent = (mobileStepped = false) => {
    if (!detail) return null;
    const showSummary = !mobileStepped || inspectorStep === 0;
    const showDispatch = !mobileStepped || inspectorStep === 1;
    const showInvoice = !mobileStepped || inspectorStep === 2;
    const transitions = ORDER_STATUS_TRANSITIONS[detail.order.status];
    const hasDeliveryInput = Object.values(deliveryInputs).some(
      (v) => (Number(v.dispatchedQty) || 0) > 0 || (Number(v.deliveredQty) || 0) > 0,
    );

    return (
      <div className="space-y-3.5">
        {mobileStepped && (
          <StepProgress
            steps={['Summary', 'Dispatch', 'Invoice']}
            currentStep={inspectorStep}
            onSelectStep={setInspectorStep}
            allowJump
          />
        )}

        {showSummary && (
          <>
            <div className="space-y-3 rounded-[14px] border border-border-default bg-[var(--fintech-surface-soft)] p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11.5px] font-medium text-text-secondary">Order ID</p>
                  <CopyCode code={detail.order.orderNumber} />
                </div>
                <StatusDot tone={orderStatusTone(detail.order.status)} className="text-[12px]">
                  {ORDER_STATUS_LABELS[detail.order.status]}
                </StatusDot>
              </div>
              <OrderStepper status={detail.order.status} />
            </div>

            <div className="space-y-2 rounded-[14px] border border-border-default bg-[var(--fintech-surface-soft)] p-3.5 text-[13px]">
              <div className="flex justify-between gap-2">
                <span className="text-text-secondary">Company</span>
                <span className="text-right font-semibold text-text-primary">
                  {detail.order.customerSnapshot.companyName}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-text-secondary">Customer</span>
                <span className="text-right font-medium text-text-primary">
                  {detail.order.customerSnapshot.name}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-text-secondary">Mobile</span>
                <span className="doc-code text-right font-medium text-text-primary">
                  {detail.order.customerSnapshot.mobile}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-text-secondary">Payment</span>
                <StatusDot tone={orderStatusTone(detail.order.paymentStatus)} className="text-[12.5px]">
                  {PAYMENT_STATUS_LABELS[detail.order.paymentStatus]}
                </StatusDot>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-separator-border pt-2">
                <span className="text-text-secondary">Order Total</span>
                <span className="text-[14px] font-bold text-text-primary tabular-nums">
                  <Money paise={detail.order.totalPaise} />
                </span>
              </div>
              {detail.order.customerNotes && (
                <div className="flex justify-between gap-2 border-t border-separator-border pt-2">
                  <span className="text-text-secondary">Note</span>
                  <span className="text-right font-medium text-text-primary">
                    {detail.order.customerNotes}
                  </span>
                </div>
              )}
            </div>

            {transitions.length > 0 && (
              <div className={transitions.length > 1 ? 'grid grid-cols-2 gap-2' : 'grid grid-cols-1'}>
                {transitions.map((next) => {
                  const actionLabel =
                    next === 'CANCELLED'
                      ? 'Cancel Order'
                      : ORDER_STATUS_LABELS[next] === 'Confirmed'
                        ? 'Confirm Order'
                        : `Mark ${ORDER_STATUS_LABELS[next]}`;
                  return (
                    <Button
                      key={next}
                      size="sm"
                      className="min-h-[38px] w-full"
                      variant={next === 'CANCELLED' ? 'danger' : 'primary'}
                      loading={busy}
                      onClick={() => changeStatus(next)}
                    >
                      {actionLabel}
                    </Button>
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* Items & Partial Delivery */}
        {showDispatch && (
          <div className="space-y-2.5">
            <p className="flex items-center gap-1.5 text-[13.5px] font-semibold text-text-primary">
              <RiTruckLine className="h-4 w-4 text-text-secondary" /> Items &amp; Partial Delivery
            </p>
            {detail.items.map((item) => (
              <div
                key={item._id}
                className="rounded-[14px] border border-border-default bg-[var(--fintech-surface)] p-3.5"
              >
                <div className="flex items-baseline justify-between gap-2 text-[13.5px] font-semibold">
                  <span className="min-w-0 truncate text-text-primary">
                    {item.productSnapshot.name}
                    {item.productSnapshot.variantLabel ? ` (${item.productSnapshot.variantLabel})` : ''}
                    <span className="ml-1.5 text-[11.5px] font-normal text-text-secondary">
                      · {item.productSnapshot.unit}
                    </span>
                  </span>
                  <span className="shrink-0 tabular-nums">
                    <Money paise={item.lineTotalPaise} />
                  </span>
                </div>

                <div className="mt-2.5 grid grid-cols-4 gap-1 rounded-[10px] bg-[var(--fintech-surface-soft)] px-2 py-2 text-center tabular-nums">
                  <div>
                    <p className="text-[10.5px] font-medium text-text-tertiary">Ordered</p>
                    <p className="mt-0.5 text-[13px] font-bold text-text-primary">{item.orderedQty}</p>
                  </div>
                  <div>
                    <p className="text-[10.5px] font-medium text-text-tertiary">Sent</p>
                    <p className="mt-0.5 text-[13px] font-bold text-text-primary">{item.dispatchedQty}</p>
                  </div>
                  <div>
                    <p className="text-[10.5px] font-medium text-text-tertiary">Delivered</p>
                    <p className="mt-0.5 text-[13px] font-bold text-text-primary">{item.deliveredQty}</p>
                  </div>
                  <div>
                    <p className="text-[10.5px] font-medium text-text-tertiary">Left</p>
                    <p className="mt-0.5 text-[13px] font-bold text-text-primary">{item.remainingQty}</p>
                  </div>
                </div>

                {detail.order.status !== 'CANCELLED' && item.remainingQty > 0 && (
                  <div className="mt-2.5 grid grid-cols-2 gap-2.5">
                    <Input
                      label="Add Dispatched"
                      type="number"
                      min={0}
                      className="min-h-[38px]"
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
                      className="min-h-[38px]"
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
            {detail.order.status !== 'CANCELLED' && detail.items.some((i) => i.remainingQty > 0) && (
              <>
                <Textarea
                  className="min-h-[54px] py-2.5"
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
                  Record Delivery Update
                </Button>
              </>
            )}
          </div>
        )}

        {/* Invoice */}
        {showInvoice && (detail.invoice || detail.order.status !== 'CANCELLED' || mobileStepped) && (
          <div className={mobileStepped ? 'space-y-3' : 'border-t border-separator-border pt-3'}>
            {mobileStepped && (
              <div className="space-y-2 rounded-[14px] border border-border-default bg-[var(--fintech-surface-soft)] p-3.5 text-[13px]">
                <div className="flex justify-between gap-2">
                  <span className="text-text-secondary">Customer</span>
                  <span className="text-right font-semibold text-text-primary">
                    {detail.order.customerSnapshot.companyName}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-text-secondary">Order Total</span>
                  <span className="font-bold text-text-primary tabular-nums">
                    <Money paise={detail.order.totalPaise} />
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-text-secondary">Payment</span>
                  <StatusDot tone={orderStatusTone(detail.order.paymentStatus)} className="text-[12.5px]">
                    {PAYMENT_STATUS_LABELS[detail.order.paymentStatus]}
                  </StatusDot>
                </div>
                {!detail.invoice && detail.order.status !== 'CANCELLED' && (
                  <p className="border-t border-separator-border pt-2 text-[11.5px] leading-relaxed text-text-secondary">
                    Issuing an invoice posts{' '}
                    <span className="font-semibold text-text-primary">
                      <Money paise={detail.order.totalPaise} />
                    </span>{' '}
                    to the customer&apos;s ledger and unlocks PDF download.
                  </p>
                )}
              </div>
            )}
            {detail.invoice ? (
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="secondary"
                  className="w-full"
                  onClick={() => setViewingInvoiceId(detail.invoice!._id)}
                >
                  <RiEyeLine className="h-4 w-4" /> View Invoice
                </Button>
                <Button
                  className="w-full"
                  loading={downloadingInv}
                  onClick={() => {
                    const inv = detail.invoice!;
                    setDownloadingInv(true);
                    void downloadAuthorizedFile(
                      `/api/v1/finance/invoices/${inv._id}/pdf`,
                      `${inv.invoiceNumber}.pdf`,
                    )
                      .catch((err) => toast((err as Error).message || 'Could not download invoice PDF', 'error'))
                      .finally(() => setDownloadingInv(false));
                  }}
                >
                  <RiDownloadLine className="h-4 w-4" /> Download PDF
                </Button>
              </div>
            ) : detail.order.status !== 'CANCELLED' ? (
              <Button className="w-full" loading={busy} onClick={generateInvoice}>
                <RiFileTextLine className="h-4 w-4" /> Generate Invoice (Add to Ledger)
              </Button>
            ) : (
              mobileStepped && (
                <p className="py-4 text-center text-[13px] text-text-secondary">
                  Cancelled orders do not generate an invoice.
                </p>
              )
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="stagger-page space-y-3.5 lg:space-y-4">
      <DesktopPageHeader
        icon={<RiFileList3Line className="h-5 w-5" />}
        title="Orders"
        countLabel={`${filteredOrders.length} order${filteredOrders.length === 1 ? '' : 's'}`}
        actions={
          <div
            role="group"
            aria-label="Order view mode"
            className="inline-flex rounded-lg border border-border-default bg-[var(--fintech-surface)] p-0.5"
          >
            <button
              type="button"
              onClick={() => setViewMode('grouped')}
              className={`rounded-md px-3 py-1.5 text-[12px] font-semibold transition-colors cursor-pointer ${
                viewMode === 'grouped'
                  ? 'bg-[#111317] text-white dark:bg-white dark:text-[#111317]'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              By Client
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`rounded-md px-3 py-1.5 text-[12px] font-semibold transition-colors cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-[#111317] text-white dark:bg-white dark:text-[#111317]'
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
          className="inline-flex rounded-lg border border-border-default bg-[var(--fintech-surface)] p-0.5"
        >
          <button
            type="button"
            onClick={() => setViewMode('grouped')}
            className={`rounded-md px-2.5 py-1 text-[11.5px] font-semibold transition-colors cursor-pointer ${
              viewMode === 'grouped'
                ? 'bg-[#111317] text-white dark:bg-white dark:text-[#111317]'
                : 'text-text-secondary'
            }`}
          >
            By Client
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`rounded-md px-2.5 py-1 text-[11.5px] font-semibold transition-colors cursor-pointer ${
              viewMode === 'list'
                ? 'bg-[#111317] text-white dark:bg-white dark:text-[#111317]'
                : 'text-text-secondary'
            }`}
          >
            All
          </button>
        </div>
      </div>

      {/* Compact Mobile Queue Summary */}
      <div className="grid grid-cols-3 gap-2 lg:hidden">
        <div className="rounded-xl border border-border-default bg-[var(--fintech-surface)] px-3 py-2">
          <p className="text-[11px] font-medium text-text-secondary">New</p>
          <p className="mt-0.5 text-[15px] font-semibold text-text-primary tabular-nums">{newCount}</p>
        </div>
        <div className="rounded-xl border border-border-default bg-[var(--fintech-surface)] px-3 py-2">
          <p className="text-[11px] font-medium text-text-secondary">In Dispatch</p>
          <p className="mt-0.5 text-[15px] font-semibold text-text-primary tabular-nums">{dispatchCount}</p>
        </div>
        <div className="rounded-xl border border-border-default bg-[var(--fintech-surface)] px-3 py-2">
          <p className="text-[11px] font-medium text-text-secondary">Delivered</p>
          <p className="mt-0.5 text-[15px] font-semibold text-text-primary tabular-nums">{deliveredCount}</p>
        </div>
      </div>

      <DesktopToolbar
        filters={filters.map((f) => ({
          key: f,
          label: f === 'ALL' ? 'All' : ORDER_STATUS_LABELS[f as OrderStatus],
        }))}
        activeFilter={statusFilter}
        onFilterChange={(f) => {
          setStatusFilter(f);
          setDetail(null);
        }}
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search orders"
        countLabel={`${filteredOrders.length} order${filteredOrders.length === 1 ? '' : 's'}`}
        actions={
          <div
            role="group"
            aria-label="Order view mode"
            className="hidden rounded-lg border border-border-default bg-[var(--fintech-surface)] p-0.5 lg:inline-flex"
          >
            <button
              type="button"
              onClick={() => setViewMode('grouped')}
              className={`rounded-md px-2.5 py-1 text-[12px] font-semibold transition-colors cursor-pointer ${
                viewMode === 'grouped'
                  ? 'bg-[#111317] text-white dark:bg-white dark:text-[#111317]'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              By Client
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`rounded-md px-2.5 py-1 text-[12px] font-semibold transition-colors cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-[#111317] text-white dark:bg-white dark:text-[#111317]'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              All Orders
            </button>
          </div>
        }
      />

      {loading && orders.length === 0 ? (
        <PageLoader />
      ) : filteredOrders.length === 0 ? (
        <EmptyState icon={<RiFileTextLine className="h-6 w-6" />} title="No matching orders" />
      ) : (
        <>
          {/* Mobile Compact Single-Surface Orders View */}
          <div className="divide-y divide-separator-border overflow-hidden rounded-[14px] border border-border-default bg-[var(--fintech-surface)] shadow-[var(--fintech-card-shadow)] lg:hidden">
            {viewMode === 'grouped'
              ? customerGroups.map((g) => {
                  const isOpen = Boolean(expandedCustomers[g.key]);
                  return (
                    <div key={g.key}>
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => toggleCustomerGroup(g.key)}
                        className={`flex w-full items-center justify-between gap-2.5 px-3 py-2.5 text-left transition-colors cursor-pointer ${
                          isOpen ? 'bg-[var(--fintech-surface-soft)]' : 'hover:bg-[var(--fintech-surface-soft)]/60'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13.5px] font-semibold text-text-primary">
                            {g.companyName}
                          </p>
                          <p className="mt-0.5 text-[11px] text-text-secondary tabular-nums">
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
                              className={`h-4 w-4 transition-transform duration-150 ${
                                isOpen ? 'rotate-180' : ''
                              }`}
                            />
                          </span>
                        </div>
                      </button>

                      {isOpen && (
                        <div className="divide-y divide-separator-border border-t border-separator-border bg-[var(--fintech-surface)]">
                          {g.orders.map((o) => (
                            <button
                              key={o._id}
                              type="button"
                              onClick={() => void openOrder(o._id)}
                              className="flex w-full items-center justify-between gap-2 py-2.5 pl-4 pr-3 text-left transition-colors active:bg-[var(--fintech-surface-soft)] cursor-pointer"
                            >
                              <div className="min-w-0">
                                <p className="doc-code truncate text-[13px] font-semibold text-text-primary">
                                  {o.orderNumber}
                                </p>
                                <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-text-secondary tabular-nums">
                                  <span>{formatDateShort(o.createdAt)}</span>
                                  <span>·</span>
                                  <span className="inline-flex items-center gap-1">
                                    <span className={`h-1.5 w-1.5 rounded-full ${orderStatusDotClass(o.status)}`} />
                                    {ORDER_STATUS_LABELS[o.status]} · {PAYMENT_STATUS_LABELS[o.paymentStatus]}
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
                      )}
                    </div>
                  );
                })
              : filteredOrders.map((o) => (
                  <button
                    key={o._id}
                    type="button"
                    onClick={() => void openOrder(o._id)}
                    className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left transition-colors active:bg-[var(--fintech-surface-soft)] cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[13.5px] font-semibold text-text-primary">
                        {o.customerSnapshot.companyName}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-text-secondary tabular-nums">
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

          {/* Desktop 7/5 Master-Detail Workspace */}
          <div className="hidden lg:grid lg:grid-cols-12 lg:items-start lg:gap-5">
            <div className="col-span-7 overflow-x-auto rounded-2xl border border-border-default bg-[var(--fintech-surface)] shadow-[var(--fintech-card-shadow)]">
              <table className="w-full text-left text-[13.5px]">
                <thead className="border-b border-border-default bg-[var(--fintech-surface-soft)] text-[11.5px] font-semibold text-text-tertiary">
                  <tr>
                    <th className="px-4 py-3">{viewMode === 'grouped' ? 'Customer / Order' : 'Order'}</th>
                    <th className="px-4 py-3">{viewMode === 'grouped' ? 'Latest / Payment' : 'Customer'}</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Total</th>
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
                              className={`cursor-pointer transition-colors ${
                                isOpen
                                  ? 'bg-[var(--fintech-surface-soft)]'
                                  : 'hover:bg-[var(--fintech-surface-soft)]/70'
                              }`}
                            >
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-2">
                                  <RiArrowDownSLine
                                    className={`h-4 w-4 shrink-0 text-text-secondary transition-transform duration-150 ${
                                      isOpen ? 'rotate-180' : ''
                                    }`}
                                  />
                                  <span className="font-semibold text-text-primary">{g.companyName}</span>
                                </div>
                              </td>
                              <td className="px-4 py-3 text-[12px] text-text-secondary tabular-nums">
                                Latest {formatDateShort(g.latestDate)}
                              </td>
                              <td className="px-4 py-3">
                                <span className="text-[12px] font-medium text-text-secondary tabular-nums">
                                  {g.orders.length} order{g.orders.length === 1 ? '' : 's'}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-right font-semibold tabular-nums">
                                <Money paise={g.totalPaise} />
                              </td>
                            </tr>
                            {isOpen &&
                              g.orders.map((o) => {
                                const selected = detail?.order._id === o._id;
                                return (
                                  <tr
                                    key={o._id}
                                    onClick={() => void openOrder(o._id)}
                                    className={`cursor-pointer transition-colors ${
                                      selected
                                        ? 'bg-[var(--fintech-surface-soft)]'
                                        : 'hover:bg-[var(--fintech-surface-soft)]/50'
                                    }`}
                                  >
                                    <td className="doc-code py-2.5 pl-10 pr-4 font-semibold text-text-primary">
                                      {o.orderNumber}
                                    </td>
                                    <td className="px-4 py-2.5 text-[12px] text-text-secondary tabular-nums">
                                      {formatDateShort(o.createdAt)} · {PAYMENT_STATUS_LABELS[o.paymentStatus]}
                                    </td>
                                    <td className="px-4 py-2.5">
                                      <StatusDot tone={orderStatusTone(o.status)} className="text-[12px]">
                                        {ORDER_STATUS_LABELS[o.status]}
                                      </StatusDot>
                                    </td>
                                    <td className="px-4 py-2.5 text-right font-semibold tabular-nums">
                                      <Money paise={o.totalPaise} />
                                    </td>
                                  </tr>
                                );
                              })}
                          </Fragment>
                        );
                      })
                    : filteredOrders.map((o) => {
                        const selected = detail?.order._id === o._id;
                        return (
                          <tr
                            key={o._id}
                            onClick={() => void openOrder(o._id)}
                            className={`cursor-pointer transition-colors ${
                              selected
                                ? 'bg-[var(--fintech-surface-soft)]'
                                : 'hover:bg-[var(--fintech-surface-soft)]/70'
                            }`}
                          >
                            <td className="doc-code px-4 py-3 font-semibold text-text-primary">
                              {o.orderNumber}
                            </td>
                            <td className="px-4 py-3">
                              <p className="font-semibold text-text-primary">
                                {o.customerSnapshot.companyName}
                              </p>
                              <p className="text-[11.5px] text-text-secondary">
                                {formatDateShort(o.createdAt)} · {o.customerSnapshot.name}
                              </p>
                            </td>
                            <td className="px-4 py-3">
                              <StatusDot tone={orderStatusTone(o.status)} className="text-[12px]">
                                {ORDER_STATUS_LABELS[o.status]}
                              </StatusDot>
                            </td>
                            <td className="px-4 py-3 text-right font-semibold tabular-nums">
                              <Money paise={o.totalPaise} />
                            </td>
                          </tr>
                        );
                      })}
                </tbody>
              </table>
            </div>

            <div className="sticky top-20 col-span-5 max-h-[calc(100dvh-96px)] overflow-y-auto rounded-2xl border border-border-default bg-[var(--fintech-surface)] p-5 shadow-[var(--fintech-card-shadow)]">
              {detailLoading && !detail ? (
                <PageLoader />
              ) : detail ? (
                renderInspectorContent()
              ) : (
                <div className="flex min-h-[260px] flex-col items-center justify-center text-center">
                  <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--fintech-surface-soft)] text-text-secondary">
                    <RiFileTextLine className="h-5 w-5" />
                  </div>
                  <p className="mt-3 text-[14px] font-semibold text-text-primary">
                    Select an order to inspect
                  </p>
                  <p className="mt-1 max-w-xs text-[12.5px] text-text-secondary">
                    Update dispatch progress, record partial deliveries, and issue PDF invoices inline.
                  </p>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* Mobile Sheet Inspector */}
      <div className="lg:hidden">
        <Sheet
          open={Boolean(detail)}
          onClose={() => {
            setDetail(null);
            if (routeOrderId) navigate('/admin/orders', { replace: true });
          }}
          title={detail?.order.orderNumber ?? 'Order'}
          footer={
            detail ? (
              (() => {
                const hasTransitions = ORDER_STATUS_TRANSITIONS[detail.order.status].length > 0;
                const hasDeliveryInput = Object.values(deliveryInputs).some(
                  (v) => (Number(v.dispatchedQty) || 0) > 0 || (Number(v.deliveredQty) || 0) > 0,
                );
                const nextVariant =
                  inspectorStep === 0
                    ? hasTransitions
                      ? 'secondary'
                      : 'primary'
                    : hasDeliveryInput
                      ? 'secondary'
                      : 'primary';
                const doneVariant =
                  detail.order.status === 'CANCELLED' && !detail.invoice ? 'primary' : 'secondary';

                return (
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="secondary"
                      className="flex-1"
                      onClick={() =>
                        inspectorStep === 0 ? setDetail(null) : setInspectorStep((s) => s - 1)
                      }
                    >
                      {inspectorStep === 0 ? 'Close' : 'Back'}
                    </Button>
                    {inspectorStep < 2 ? (
                      <Button
                        type="button"
                        variant={nextVariant}
                        className="flex-1"
                        onClick={() => setInspectorStep((s) => s + 1)}
                      >
                        {inspectorStep === 0 ? (
                          <>
                            Dispatch <RiArrowRightSLine className="h-4 w-4" />
                          </>
                        ) : (
                          <>
                            Invoice <RiArrowRightSLine className="h-4 w-4" />
                          </>
                        )}
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        variant={doneVariant}
                        className="flex-1"
                        onClick={() => setDetail(null)}
                      >
                        Done
                      </Button>
                    )}
                  </div>
                );
              })()
            ) : undefined
          }
        >
          {renderInspectorContent(true)}
        </Sheet>
      </div>

      <InvoiceViewSheet
        invoiceId={viewingInvoiceId}
        fallback={
          detail?.invoice
            ? {
                invoiceNumber: detail.invoice.invoiceNumber,
                orderNumber: detail.order.orderNumber,
                paymentStatus: detail.order.paymentStatus,
                issuedAt: detail.order.createdAt,
                subtotalPaise: detail.order.totalPaise,
                gstPaise: 0,
                totalPaise: detail.order.totalPaise,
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
