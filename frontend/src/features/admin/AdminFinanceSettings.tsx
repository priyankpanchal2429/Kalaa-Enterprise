import { useEffect, useState } from 'react';
import { RiArrowDownSLine, RiWallet3Line, RiSendPlaneLine, RiArrowGoBackLine, RiShieldCheckLine, RiLogoutBoxRLine, RiMessage3Line, RiFileList3Line, RiSettings3Line } from '@remixicon/react';
import {
  PAYMENT_METHOD_LABELS,
  REMINDER_TEMPLATE_KEYS,
  calculateRatioPercent,
  type PaymentMethod,
  type ReminderTemplateKey,
} from '@kalaa/shared';
import { useCachedQuery } from '@/hooks/use-cached-query';
import { invalidateCache } from '@/lib/cache';
import { DesktopToolbar } from '@/components/DesktopToolbar';
import { CustomerQrShareCard } from '@/components/AppInstallCard';
import { RecordPaymentSheet } from '@/components/RecordPaymentSheet';
import { SendLedgerSheet } from '@/components/SendLedgerSheet';
import {
  CollectionDonut,
  MiniSparkline,
  OdometerPercent,
  ReceivableShareList,
} from '@/components/VisualAids';
import { apiRequest } from '../../lib/api';
import { useApp } from '../../contexts/AppContext';
import {
  Button,
  Card,
  DesktopPageHeader,
  EmptyState,
  Input,
  Money,
  OdometerText,
  PageHeading,
  PageLoader,
  Select,
  Sheet,
  StatusDot,
  Textarea,
  ToggleSwitch,
  formatDateShort,
} from '../../components/ui';
import { PushOptInCard } from '../../components/PushCard';
import { SessionsCard } from '../../components/SessionsCard';

interface OutstandingCustomer {
  _id: string;
  customerCode: string;
  name: string;
  companyName: string;
  mobile: string;
  cachedTotalBilledPaise: number;
  cachedTotalPaidPaise: number;
  cachedOutstandingPaise: number;
  lastPaymentAt?: string;
}

interface PaymentRow {
  _id: string;
  paymentNumber: string;
  customerId?: { _id: string; name: string; companyName: string };
  amountPaise: number;
  type: 'PAYMENT' | 'REVERSAL' | 'ADJUSTMENT';
  isReversed: boolean;
  method: PaymentMethod;
  reference: string;
  paymentDate: string;
}

export function AdminPaymentsPage() {
  const { liveTick, toast } = useApp();
  const [tab, setTab] = useState<'outstanding' | 'payments'>('outstanding');
  const [sort, setSort] = useState('highest');
  const [searchQuery, setSearchQuery] = useState('');

  const [payOpen, setPayOpen] = useState(false);
  const [payPreset, setPayPreset] = useState<{ customerId: string; amountRupees: string }>({
    customerId: '',
    amountRupees: '',
  });
  const [reminderTarget, setReminderTarget] = useState<OutstandingCustomer | null>(null);
  const [ledgerTarget, setLedgerTarget] = useState<OutstandingCustomer | null>(null);
  const [tplKey, setTplKey] = useState<ReminderTemplateKey>('FRIENDLY');
  const [customMsg, setCustomMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [reversingId, setReversingId] = useState<string | null>(null);
  const [reverseTarget, setReverseTarget] = useState<PaymentRow | null>(null);
  const [reverseReason, setReverseReason] = useState('');
  const [reverseError, setReverseError] = useState('');

  const {
    data: financeData,
    loading,
    error,
    refetch: load,
  } = useCachedQuery<[OutstandingCustomer[], OutstandingCustomer[], PaymentRow[]]>(
    `admin:payments:${sort}`,
    () =>
      Promise.all([
        apiRequest<OutstandingCustomer[]>(`/api/v1/finance/outstanding?sort=${sort}`),
        apiRequest<OutstandingCustomer[]>('/api/v1/customers?status=APPROVED'),
        apiRequest<PaymentRow[]>('/api/v1/finance/payments'),
      ]),
    {
      refreshToken: liveTick,
      onError: (err) => toast(err.message, 'error'),
    },
  );
  const outstanding = financeData?.[0] ?? [];
  const allCustomers = financeData?.[1] ?? [];
  const payments = financeData?.[2] ?? [];

  const openPayModal = (customerId = '', amountRupees = '') => {
    setPayPreset({ customerId, amountRupees });
    setPayOpen(true);
  };

  const openReverseSheet = (p: PaymentRow) => {
    setReverseTarget(p);
    setReverseReason('');
    setReverseError('');
  };

  const confirmReversePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reverseTarget || reversingId) return;
    const cleanReason = reverseReason.trim();
    if (cleanReason.length < 5) {
      setReverseError('Enter a clear reason (at least 5 characters)');
      return;
    }
    setReverseError('');
    setReversingId(reverseTarget._id);
    try {
      await apiRequest(`/api/v1/finance/payments/${reverseTarget._id}/reverse`, {
        method: 'POST',
        body: JSON.stringify({ reason: cleanReason }),
      });
      toast('Payment reversed via audit entry', 'info');
      setReverseTarget(null);
      setReverseReason('');
      load();
    } catch (err) {
      setReverseError((err as Error).message);
    } finally {
      setReversingId(null);
    }
  };

  const sendReminder = async (openWhatsApp: boolean) => {
    if (!reminderTarget) return;
    if (tplKey === 'CUSTOM' && customMsg.trim().length < 3) {
      toast('Enter a custom reminder message', 'error');
      return;
    }
    setBusy(true);
    try {
      const resp = await apiRequest<{ message: string; whatsappUrl: string }>(
        '/api/v1/finance/reminders',
        {
          method: 'POST',
          body: JSON.stringify({
            customerId: reminderTarget._id,
            templateKey: tplKey,
            customMessage: tplKey === 'CUSTOM' ? customMsg : undefined,
            sendWhatsAppLog: openWhatsApp,
          }),
        },
      );
      toast('Payment reminder sent', 'success');
      if (openWhatsApp) {
        window.open(resp.whatsappUrl, '_blank', 'noopener,noreferrer');
      }
      setReminderTarget(null);
      setTplKey(REMINDER_TEMPLATE_KEYS.FRIENDLY);
      setCustomMsg('');
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  if (loading && !financeData) return <PageLoader />;
  if (!financeData) {
    return (
      <EmptyState
        icon={<RiWallet3Line className="h-6 w-6" />}
        title="Could not load payments"
        description={error?.message || 'Check your connection and try again.'}
        action={<Button onClick={() => void load()}>Retry</Button>}
      />
    );
  }

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredOutstanding = normalizedQuery
    ? outstanding.filter(
        (c) =>
          c.companyName.toLowerCase().includes(normalizedQuery) ||
          c.name.toLowerCase().includes(normalizedQuery) ||
          c.mobile.toLowerCase().includes(normalizedQuery) ||
          c.customerCode.toLowerCase().includes(normalizedQuery),
      )
    : outstanding;
  const filteredPayments = normalizedQuery
    ? payments.filter(
        (p) =>
          p.paymentNumber.toLowerCase().includes(normalizedQuery) ||
          (p.customerId?.companyName ?? '').toLowerCase().includes(normalizedQuery) ||
          (p.reference ?? '').toLowerCase().includes(normalizedQuery),
      )
    : payments;

  const totalOutstandingPaise = outstanding.reduce((sum, c) => sum + c.cachedOutstandingPaise, 0);
  const totalBilledPaise = allCustomers.reduce((sum, c) => sum + (c.cachedTotalBilledPaise ?? 0), 0);
  const totalCollectedPaise = allCustomers.reduce((sum, c) => sum + (c.cachedTotalPaidPaise ?? 0), 0);
  const collectionPct = calculateRatioPercent(totalCollectedPaise, totalBilledPaise);
  const paymentSparkValues = payments
    .filter((p) => p.type === 'PAYMENT' && !p.isReversed)
    .slice(0, 10)
    .map((p) => p.amountPaise);

  return (
    <div className="stagger-page space-y-4 lg:space-y-5">
      <DesktopPageHeader
        icon={<RiWallet3Line className="h-5 w-5" />}
        title="Payments & Ledger"
        countLabel={`${outstanding.length} due · ${payments.length} receipts`}
        actions={
          <Button onClick={() => openPayModal()}>
            <RiWallet3Line className="h-4 w-4" /> Record Payment
          </Button>
        }
      />

      <div className="flex items-center justify-between gap-2 lg:hidden">
        <PageHeading className="truncate">Payments &amp; Ledger</PageHeading>
        <Button size="sm" onClick={() => openPayModal()}>
          <RiWallet3Line className="h-4 w-4" /> Record
        </Button>
      </div>

      {/* Mobile Compact 3-Up Summary Strip */}
      <div className="grid grid-cols-3 gap-2 lg:hidden">
        <div className="fintech-black-card rounded-2xl px-3 py-2.5">
          <p className="text-[10.5px] font-medium text-white/70">Outstanding</p>
          <p className="font-display mt-0.5 text-[14px] font-semibold text-white tabular-nums">
            <Money paise={totalOutstandingPaise} compact animate />
          </p>
        </div>
        <div className="rounded-2xl border border-border-default bg-[var(--fintech-surface)] px-3 py-2.5">
          <p className="text-[10.5px] font-medium text-text-secondary">Due Accounts</p>
          <p className="font-display mt-0.5 text-[14px] font-semibold text-text-primary tabular-nums">
            <OdometerText value={String(outstanding.length)} />
          </p>
        </div>
        <div className="rounded-2xl border border-border-default bg-[var(--fintech-surface)] px-3 py-2.5">
          <p className="text-[10.5px] font-medium text-text-secondary">Receipts</p>
          <p className="font-display mt-0.5 text-[14px] font-semibold text-text-primary tabular-nums">
            <OdometerText value={String(payments.length)} />
          </p>
        </div>
      </div>

      {/* Desktop 4-Column Dashboard-Matched KPI Row */}
      <section className="stagger-grid hidden grid-cols-2 gap-4 xl:grid-cols-4 lg:grid">
        <div className="fintech-black-card flex flex-col justify-between rounded-2xl p-5 shadow-md">
          <div className="flex items-center justify-between text-[12px] font-medium text-white/70">
            <span>Total Outstanding</span>
            <span className="tabular-nums">{outstanding.length} due</span>
          </div>
          <div className="font-display mt-2.5 text-[28px] font-semibold leading-none tracking-[-0.025em] text-white tabular-nums">
            <Money paise={totalOutstandingPaise} compact animate />
          </div>
          <div>
            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
              <div
                className="anim-sweep h-full rounded-full bg-[#4ade80] transition-[width] duration-700"
                style={{ width: `${collectionPct}%` }}
              />
            </div>
            <div className="mt-2.5 flex items-center justify-between text-[12px] text-white/65">
              <span>Pending receivables</span>
              <span className="tabular-nums">{collectionPct}% collected</span>
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-border-default bg-[var(--fintech-surface)] p-5 shadow-[var(--fintech-card-shadow)]">
          <div className="flex items-center justify-between text-[12px] font-medium text-text-secondary">
            <span>Total Collected</span>
            <MiniSparkline values={paymentSparkValues} />
          </div>
          <div className="font-display mt-2.5 text-[28px] font-semibold leading-none tracking-[-0.025em] text-text-primary tabular-nums">
            <Money paise={totalCollectedPaise} compact animate />
          </div>
          <div className="mt-3 flex items-center justify-between text-[12px] text-text-tertiary">
            <span>Across {allCustomers.length} clients</span>
            <span className="font-semibold text-status-lime-text">Verified</span>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-border-default bg-[var(--fintech-surface)] p-5 shadow-[var(--fintech-card-shadow)]">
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
            <span>Of <Money paise={totalBilledPaise} compact /> billed</span>
            <span className="font-semibold text-status-lime-text">Synced</span>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-border-default bg-[var(--fintech-surface)] p-5 shadow-[var(--fintech-card-shadow)]">
          <div className="flex items-center justify-between text-[12px] font-medium text-text-secondary">
            <span>Ledger Activity</span>
            <StatusDot tone={outstanding.length > 0 ? 'orange' : 'green'} className="text-[11.5px]">
              {outstanding.length > 0 ? 'Dues Active' : 'Settled'}
            </StatusDot>
          </div>
          <div className="font-display mt-2.5 text-[28px] font-semibold leading-none tracking-[-0.025em] text-text-primary tabular-nums">
            <OdometerText value={`${payments.length} Entries`} />
          </div>
          <div className="mt-3 flex items-center justify-between text-[12px] text-text-tertiary">
            <span>{outstanding.length} accounts due</span>
            <span className="font-semibold text-text-primary">Auditable</span>
          </div>
        </div>
      </section>

      <DesktopToolbar
        filters={[
          { key: 'outstanding', label: `Outstanding (${filteredOutstanding.length})` },
          { key: 'payments', label: `Payment History (${filteredPayments.length})` },
        ]}
        activeFilter={tab}
        onFilterChange={(k) => setTab(k as 'outstanding' | 'payments')}
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder={
          tab === 'outstanding' ? 'Search customer or code' : 'Search receipt # or customer'
        }
        actions={
          <div className="flex items-center gap-2">
            {tab === 'outstanding' && (
              <div className="relative">
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                  aria-label="Sort outstanding customers"
                  className="h-10 appearance-none rounded-[10px] border border-border-default bg-[var(--fintech-surface)] pl-3 pr-8 text-body-2-medium text-text-primary outline-none transition-colors focus:border-border-focus lg:h-9 cursor-pointer"
                >
                  <option value="highest">Highest Outstanding</option>
                  <option value="lowest">Lowest Outstanding</option>
                  <option value="oldest">Oldest Pending</option>
                  <option value="name">Customer Name</option>
                </select>
                <RiArrowDownSLine
                  className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary"
                  aria-hidden="true"
                />
              </div>
            )}
            <Button
              className="hidden lg:inline-flex"
              onClick={() => openPayModal()}
            >
              <RiWallet3Line className="h-4 w-4" /> Record Payment
            </Button>
          </div>
        }
      />

      {tab === 'outstanding' && (
        <div className="space-y-3">
          {filteredOutstanding.length === 0 ? (
            <EmptyState
              icon={<RiWallet3Line className="h-6 w-6" />}
              title="No pending balances"
              description="No customers match this filter right now."
            />
          ) : (
            <>
              <div className="rounded-2xl border border-border-default bg-[var(--fintech-surface)] p-4 shadow-[var(--fintech-card-shadow)] lg:hidden">
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-[13.5px] font-semibold text-text-primary">Receivable Share</p>
                  <span className="text-[11.5px] text-text-tertiary">Top accounts</span>
                </div>
                <ReceivableShareList
                  items={filteredOutstanding.slice(0, 4).map((c) => ({
                    id: c._id,
                    name: c.companyName,
                    paise: c.cachedOutstandingPaise,
                  }))}
                  totalPaise={totalOutstandingPaise}
                  onSelect={(id) => {
                    const match = filteredOutstanding.find((c) => c._id === id);
                    if (match) setLedgerTarget(match);
                  }}
                />
              </div>

              <div className="stagger-grid space-y-2.5 lg:hidden">
                {filteredOutstanding.map((c) => (
                  <Card key={c._id} className="space-y-2.5 p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-[13.5px] font-semibold text-text-primary">
                          {c.companyName}
                        </p>
                        <p className="mt-0.5 truncate text-[11.5px] text-text-secondary tabular-nums">
                          {c.name} · Billed <Money paise={c.cachedTotalBilledPaise} compact /> · Paid{' '}
                          <Money paise={c.cachedTotalPaidPaise} compact />
                        </p>
                      </div>
                      <p className="shrink-0 text-[14px] font-bold text-[#dc2626] dark:text-[#f87171] tabular-nums">
                        <Money paise={c.cachedOutstandingPaise} />
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-2 border-t border-separator-border pt-2.5">
                      <div className="flex items-center gap-2">
                        <Button size="sm" variant="secondary" onClick={() => setLedgerTarget(c)}>
                          Ledger
                        </Button>
                        <Button size="sm" variant="secondary" onClick={() => setReminderTarget(c)}>
                          Remind
                        </Button>
                      </div>
                      <Button
                        size="sm"
                        onClick={() =>
                          openPayModal(c._id, String(c.cachedOutstandingPaise / 100))
                        }
                      >
                        Record Payment
                      </Button>
                    </div>
                  </Card>
                ))}
              </div>

              {/* Desktop 8/4 Split: Receivable Accounts Table + Receivable Share Card */}
              <div className="hidden lg:grid lg:grid-cols-12 lg:items-start lg:gap-5">
                <section className="col-span-8 overflow-hidden rounded-2xl border border-border-default bg-[var(--fintech-surface)] shadow-[var(--fintech-card-shadow)]">
                  <div className="flex items-center justify-between border-b border-border-default px-5 py-3.5">
                    <div>
                      <h2 className="text-[15px] font-semibold text-text-primary">Receivable Accounts</h2>
                      <p className="text-[12px] text-text-secondary">
                        Record payments, open statements, or send reminders directly
                      </p>
                    </div>
                    <span className="text-caption-1-medium text-text-tertiary tabular-nums">
                      {filteredOutstanding.length} account{filteredOutstanding.length === 1 ? '' : 's'}
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-[13.5px]">
                      <thead className="border-b border-border-default bg-[var(--fintech-surface-soft)] text-[11.5px] font-semibold text-text-tertiary">
                        <tr>
                          <th className="px-5 py-3">Customer</th>
                          <th className="px-5 py-3 text-right">Billed</th>
                          <th className="px-5 py-3 text-right">Paid</th>
                          <th className="px-5 py-3 text-right">Outstanding</th>
                          <th className="px-5 py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-separator-border">
                        {filteredOutstanding.map((c) => (
                          <tr key={c._id} className="transition-colors hover:bg-[var(--fintech-surface-soft)]/70">
                            <td className="px-5 py-3.5">
                              <p className="font-semibold text-text-primary">{c.companyName}</p>
                              <p className="text-[12px] text-text-secondary">
                                {c.name} · {c.mobile}
                              </p>
                            </td>
                            <td className="px-5 py-3.5 text-right font-medium tabular-nums whitespace-nowrap">
                              <Money paise={c.cachedTotalBilledPaise} />
                            </td>
                            <td className="px-5 py-3.5 text-right font-medium tabular-nums whitespace-nowrap">
                              <Money paise={c.cachedTotalPaidPaise} />
                            </td>
                            <td className="px-5 py-3.5 text-right font-semibold text-status-rose-text tabular-nums whitespace-nowrap">
                              <Money paise={c.cachedOutstandingPaise} />
                            </td>
                            <td className="px-5 py-3.5">
                              <div className="flex justify-end gap-2">
                                <Button
                                  size="sm"
                                  onClick={() =>
                                    openPayModal(c._id, String(c.cachedOutstandingPaise / 100))
                                  }
                                >
                                  Record
                                </Button>
                                <Button size="sm" variant="secondary" onClick={() => setLedgerTarget(c)}>
                                  <RiFileList3Line className="h-3.5 w-3.5" /> Ledger
                                </Button>
                                <Button size="sm" variant="secondary" onClick={() => setReminderTarget(c)}>
                                  <RiSendPlaneLine className="h-3.5 w-3.5" /> Remind
                                </Button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>

                <Card className="sticky top-5 col-span-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-[15px] font-semibold text-text-primary">Receivable Share</h3>
                      <p className="text-[12px] text-text-secondary">Top pending accounts</p>
                    </div>
                    <span className="text-caption-1-medium text-text-tertiary">Click for ledger</span>
                  </div>
                  <ReceivableShareList
                    items={filteredOutstanding.slice(0, 6).map((c) => ({
                      id: c._id,
                      name: c.companyName,
                      paise: c.cachedOutstandingPaise,
                    }))}
                    totalPaise={totalOutstandingPaise}
                    onSelect={(id) => {
                      const match = filteredOutstanding.find((c) => c._id === id);
                      if (match) setLedgerTarget(match);
                    }}
                  />
                </Card>
              </div>
            </>
          )}
        </div>
      )}

      {tab === 'payments' && (
        <div className="space-y-2.5">
          {filteredPayments.length === 0 ? (
            <EmptyState icon={<RiWallet3Line className="h-6 w-6" />} title="No payments found" />
          ) : (
            <>
              <div className="stagger-grid space-y-2.5 lg:hidden">
                {filteredPayments.map((p) => (
                  <Card
                    key={p._id}
                    className="flex items-center justify-between gap-2.5 p-3.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="doc-code text-[13px] font-semibold text-text-primary">
                          {p.paymentNumber}
                        </span>
                        <StatusDot
                          tone={p.type === 'REVERSAL' ? 'red' : p.isReversed ? 'orange' : 'green'}
                          className="text-[11px] text-text-secondary"
                        >
                          {p.isReversed ? 'Reversed' : p.type.charAt(0) + p.type.slice(1).toLowerCase()}
                        </StatusDot>
                      </div>
                      <p className="mt-0.5 truncate text-[12px] text-text-secondary">
                        {p.customerId?.companyName ?? 'Customer'} · {PAYMENT_METHOD_LABELS[p.method]}
                      </p>
                      <p className="mt-0.5 text-[11px] text-text-tertiary tabular-nums">
                        {formatDateShort(p.paymentDate)}
                        {p.reference ? ` · ${p.reference}` : ''}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <p
                        className={`text-[13.5px] font-semibold tabular-nums ${
                          p.type === 'REVERSAL'
                            ? 'text-[#dc2626] dark:text-[#f87171]'
                            : 'text-status-lime-text'
                        }`}
                      >
                        <Money paise={p.amountPaise} />
                      </p>
                      {p.type === 'PAYMENT' && !p.isReversed && (
                        <Button
                          size="sm"
                          variant="danger"
                          className="h-8 w-8 px-0"
                          loading={reversingId === p._id}
                          onClick={() => openReverseSheet(p)}
                          aria-label={`Reverse payment ${p.paymentNumber}`}
                          title="Reverse payment"
                        >
                          <RiArrowGoBackLine className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </Card>
                ))}
              </div>

              <section className="hidden overflow-hidden rounded-2xl border border-border-default bg-[var(--fintech-surface)] shadow-[var(--fintech-card-shadow)] lg:block">
                <div className="flex items-center justify-between border-b border-border-default px-5 py-3.5">
                  <div>
                    <h2 className="text-[15px] font-semibold text-text-primary">Payment History</h2>
                    <p className="text-[12px] text-text-secondary">
                      Auditable receipt log with reversible payment entries
                    </p>
                  </div>
                  <span className="text-caption-1-medium text-text-tertiary tabular-nums">
                    {filteredPayments.length} entr{filteredPayments.length === 1 ? 'y' : 'ies'}
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[13.5px]">
                    <thead className="border-b border-border-default bg-[var(--fintech-surface-soft)] text-[11.5px] font-semibold text-text-tertiary">
                      <tr>
                        <th className="px-5 py-3">Receipt #</th>
                        <th className="px-5 py-3">Customer</th>
                        <th className="px-5 py-3">Method &amp; Ref</th>
                        <th className="px-5 py-3">Date</th>
                        <th className="px-5 py-3">Type</th>
                        <th className="px-5 py-3 text-right">Amount</th>
                        <th className="px-5 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-separator-border">
                      {filteredPayments.map((p) => (
                        <tr key={p._id} className="transition-colors hover:bg-[var(--fintech-surface-soft)]/70">
                          <td className="doc-code px-5 py-3.5 font-semibold whitespace-nowrap">{p.paymentNumber}</td>
                          <td className="px-5 py-3.5 font-medium text-text-primary">
                            {p.customerId?.companyName ?? 'Customer'}
                          </td>
                          <td className="px-5 py-3.5 text-text-secondary">
                            {PAYMENT_METHOD_LABELS[p.method]}
                            {p.reference ? ` · ${p.reference}` : ''}
                          </td>
                          <td className="px-5 py-3.5 text-text-secondary tabular-nums whitespace-nowrap">
                            {new Date(p.paymentDate).toLocaleDateString('en-IN')}
                          </td>
                          <td className="px-5 py-3.5 whitespace-nowrap">
                            <StatusDot
                              tone={p.type === 'REVERSAL' ? 'red' : p.isReversed ? 'orange' : 'green'}
                              className="text-[12px]"
                            >
                              {p.isReversed ? 'Reversed' : p.type.charAt(0) + p.type.slice(1).toLowerCase()}
                            </StatusDot>
                          </td>
                          <td
                            className={`px-5 py-3.5 text-right font-semibold tabular-nums whitespace-nowrap ${
                              p.type === 'REVERSAL' ? 'text-status-rose-text' : 'text-status-lime-text'
                            }`}
                          >
                            <Money paise={p.amountPaise} />
                          </td>
                          <td className="px-5 py-3.5 text-right whitespace-nowrap">
                            {p.type === 'PAYMENT' && !p.isReversed && (
                              <Button
                                size="sm"
                                variant="danger"
                                loading={reversingId === p._id}
                                onClick={() => openReverseSheet(p)}
                              >
                                <RiArrowGoBackLine className="h-3.5 w-3.5" /> Reverse
                              </Button>
                            )}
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
      )}

      {/* Record Payment Drawer (shared single source of truth) */}
      <RecordPaymentSheet
        open={payOpen}
        onClose={() => setPayOpen(false)}
        initialCustomerId={payPreset.customerId}
        initialAmountRupees={payPreset.amountRupees}
        customers={allCustomers}
        onSuccess={() => {
          void load();
        }}
      />

      {/* Send Reminder Sheet */}
      <Sheet
        open={Boolean(reminderTarget)}
        onClose={() => {
          setReminderTarget(null);
          setTplKey(REMINDER_TEMPLATE_KEYS.FRIENDLY);
          setCustomMsg('');
        }}
        title={`Payment Reminder — ${reminderTarget?.companyName}`}
      >
        <div className="space-y-4">
          <p className="text-[14px]">
            Pending balance:{' '}
            <strong className="text-status-rose-text">
              <Money paise={reminderTarget?.cachedOutstandingPaise ?? 0} />
            </strong>
          </p>
          <Select
            label="Reminder Template"
            value={tplKey}
            onChange={(e) => setTplKey(e.target.value as ReminderTemplateKey)}
          >
            <option value={REMINDER_TEMPLATE_KEYS.FRIENDLY}>Friendly Reminder</option>
            <option value={REMINDER_TEMPLATE_KEYS.DUE}>Payment Due Reminder</option>
            <option value={REMINDER_TEMPLATE_KEYS.OVERDUE}>Overdue Payment Reminder</option>
            <option value={REMINDER_TEMPLATE_KEYS.CUSTOM}>Custom Message</option>
          </Select>
          {tplKey === 'CUSTOM' && (
            <Textarea
              label="Custom Message"
              value={customMsg}
              onChange={(e) => setCustomMsg(e.target.value)}
              placeholder="Write your message..."
            />
          )}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Button loading={busy} onClick={() => sendReminder(false)}>
              <RiSendPlaneLine className="h-4 w-4" /> Send In-App & Push
            </Button>
            <Button variant="secondary" loading={busy} onClick={() => sendReminder(true)}>
              <RiMessage3Line className="h-4 w-4" /> WhatsApp + Log
            </Button>
          </div>
        </div>
      </Sheet>

      <SendLedgerSheet target={ledgerTarget} onClose={() => setLedgerTarget(null)} />

      {/* Auditable Payment Reversal Sheet */}
      <Sheet
        open={Boolean(reverseTarget)}
        onClose={() => {
          setReverseTarget(null);
          setReverseReason('');
          setReverseError('');
        }}
        title={reverseTarget ? `Reverse ${reverseTarget.paymentNumber}` : 'Reverse Payment'}
        footer={
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={Boolean(reversingId)}
              onClick={() => {
                setReverseTarget(null);
                setReverseReason('');
                setReverseError('');
              }}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="reverse-payment-form"
              variant="danger"
              loading={Boolean(reversingId)}
            >
              Confirm Reversal
            </Button>
          </div>
        }
      >
        {reverseTarget && (
          <form id="reverse-payment-form" onSubmit={(e) => void confirmReversePayment(e)} className="space-y-3.5">
            <div className="space-y-1.5 rounded-[14px] border border-border-default bg-[var(--fintech-surface-soft)] p-3.5 text-[13px]">
              <div className="flex justify-between gap-2">
                <span className="text-text-secondary">Customer</span>
                <span className="font-semibold text-text-primary">
                  {reverseTarget.customerId?.companyName ?? 'Customer'}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-text-secondary">Amount</span>
                <span className="font-bold text-text-primary tabular-nums">
                  <Money paise={reverseTarget.amountPaise} />
                </span>
              </div>
            </div>
            {reverseError && (
              <div
                role="alert"
                className="rounded-xl bg-status-rose-background px-3.5 py-2.5 text-[13px] font-medium text-status-rose-text"
              >
                {reverseError}
              </div>
            )}
            <Textarea
              label="Reversal Reason (audited)"
              placeholder="Enter why this payment entry is being reversed..."
              value={reverseReason}
              onChange={(e) => {
                setReverseReason(e.target.value);
                if (reverseError) setReverseError('');
              }}
              required
            />
          </form>
        )}
      </Sheet>
    </div>
  );
}

/* ─── Admin Settings ──────────────────────────────────────────────────────── */

interface BusinessSettingsDto {
  companyName: string;
  address: string;
  mobile: string;
  whatsappNumber: string;
  gstNumber: string;
  defaultGstRateBps: number;
  allowSelfRegistration: boolean;
}

export function AdminSettingsPage() {
  const { user, logout, refreshUser, liveTick, toast } = useApp();
  const [saving, setSaving] = useState(false);
  const [formDirty, setFormDirty] = useState(false);
  const {
    data: settingsData,
    loading,
    error: settingsError,
    refetch: refetchSettings,
  } = useCachedQuery<BusinessSettingsDto>(
    'admin:settings',
    () => apiRequest<BusinessSettingsDto>('/api/v1/settings'),
    {
      refreshToken: liveTick,
      onError: (err) => toast(err.message, 'error'),
    },
  );
  const [form, setForm] = useState(() => ({
    companyName: settingsData?.companyName ?? '',
    address: settingsData?.address ?? '',
    mobile: settingsData?.mobile ?? '',
    whatsappNumber: settingsData?.whatsappNumber ?? '',
    gstNumber: settingsData?.gstNumber ?? '',
    defaultGstRatePercent: String((settingsData?.defaultGstRateBps ?? 0) / 100),
    allowSelfRegistration: settingsData?.allowSelfRegistration ?? true,
  }));
  const [twoFaQr, setTwoFaQr] = useState<string | null>(null);
  const [twoFaCode, setTwoFaCode] = useState('');
  const [twoFaPassword, setTwoFaPassword] = useState('');
  const [disableTwoFaOpen, setDisableTwoFaOpen] = useState(false);
  const [twoFaBusy, setTwoFaBusy] = useState(false);

  useEffect(() => {
    if (!settingsData || formDirty) return;
    setForm({
      companyName: settingsData.companyName,
      address: settingsData.address,
      mobile: settingsData.mobile,
      whatsappNumber: settingsData.whatsappNumber,
      gstNumber: settingsData.gstNumber,
      defaultGstRatePercent: String((settingsData.defaultGstRateBps ?? 0) / 100),
      allowSelfRegistration: settingsData.allowSelfRegistration,
    });
  }, [settingsData, formDirty]);

  const updateFormField = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    setFormDirty(true);
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/api/v1/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          companyName: form.companyName,
          address: form.address,
          mobile: form.mobile,
          whatsappNumber: form.whatsappNumber,
          gstNumber: form.gstNumber,
          defaultGstRateBps: Math.round((Number(form.defaultGstRatePercent) || 0) * 100),
          allowSelfRegistration: form.allowSelfRegistration,
        }),
      });
      setFormDirty(false);
      invalidateCache('admin:settings');
      await refetchSettings();
      toast('Settings saved', 'success');
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const start2FA = async () => {
    if (twoFaBusy) return;
    setTwoFaBusy(true);
    try {
      const resp = await apiRequest<{ qrDataUrl: string }>('/api/v1/auth/admin/2fa/setup', {
        method: 'POST',
      });
      setTwoFaQr(resp.qrDataUrl);
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setTwoFaBusy(false);
    }
  };

  const enable2FA = async () => {
    if (twoFaCode.trim().length !== 6) {
      toast('Enter the 6-digit code from your authenticator app', 'error');
      return;
    }
    setTwoFaBusy(true);
    try {
      await apiRequest('/api/v1/auth/admin/2fa/enable', {
        method: 'POST',
        body: JSON.stringify({ code: twoFaCode.trim() }),
      });
      setTwoFaQr(null);
      setTwoFaCode('');
      await refreshUser();
      toast('Two-factor authentication enabled', 'success');
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setTwoFaBusy(false);
    }
  };

  const disable2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!twoFaPassword) {
      toast('Enter your current admin password to disable 2FA', 'error');
      return;
    }
    setTwoFaBusy(true);
    try {
      await apiRequest('/api/v1/auth/admin/2fa/disable', {
        method: 'POST',
        body: JSON.stringify({ password: twoFaPassword }),
      });
      setTwoFaPassword('');
      setDisableTwoFaOpen(false);
      await refreshUser();
      toast('Two-factor authentication disabled', 'info');
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setTwoFaBusy(false);
    }
  };

  if (loading && !settingsData) return <PageLoader />;
  if (!settingsData && settingsError) {
    return (
      <EmptyState
        icon={<RiShieldCheckLine className="h-6 w-6" />}
        title="Could not load settings"
        description={settingsError.message || 'Check your connection and try again.'}
        action={<Button onClick={() => void refetchSettings()}>Retry</Button>}
      />
    );
  }

  return (
    <div className="stagger-page space-y-4 lg:space-y-5">
      <DesktopPageHeader
        icon={<RiSettings3Line className="h-5 w-5" />}
        title="Settings"
        countLabel="Business details, 2FA, push alerts & QR"
      />
      <PageHeading className="lg:hidden">Settings</PageHeading>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start lg:gap-5">
        <div className="space-y-4 lg:col-span-7">
          <Card>
            <form onSubmit={save} className="space-y-3.5">
              <h2 className="text-[15px] font-semibold text-text-primary">Business &amp; Invoice Details</h2>
              <Input label="Company Name" value={form.companyName} onChange={(e) => updateFormField('companyName', e.target.value)} />
              <Textarea label="Address" value={form.address} onChange={(e) => updateFormField('address', e.target.value)} />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Input label="Mobile Number" value={form.mobile} onChange={(e) => updateFormField('mobile', e.target.value)} />
                <Input label="WhatsApp Number" value={form.whatsappNumber} onChange={(e) => updateFormField('whatsappNumber', e.target.value)} />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Input label="GST Number" value={form.gstNumber} onChange={(e) => updateFormField('gstNumber', e.target.value)} />
                <Input label="Default GST (%)" type="number" step="0.01" min={0} max={50} value={form.defaultGstRatePercent} onChange={(e) => updateFormField('defaultGstRatePercent', e.target.value)} />
              </div>
              <ToggleSwitch
                checked={form.allowSelfRegistration}
                onChange={(next) => updateFormField('allowSelfRegistration', next)}
                label="Allow new customer self-registration"
                description="New signups wait for admin approval before ordering"
              />
              <Button type="submit" loading={saving} className="w-full sm:w-auto">
                Save Business Settings
              </Button>
            </form>
          </Card>

          <Card className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <RiShieldCheckLine className="h-5 w-5 shrink-0 text-text-primary" />
                <div className="min-w-0">
                  <p className="truncate text-[15px] font-semibold">Two-Factor Authentication (TOTP)</p>
                  <p className="text-[12px] text-text-secondary">
                    {user?.twoFactorEnabled ? 'Enabled on your admin account' : 'Optional extra protection'}
                  </p>
                </div>
              </div>
              {!user?.twoFactorEnabled && !twoFaQr && (
                <Button size="sm" variant="secondary" loading={twoFaBusy} onClick={start2FA}>
                  Set Up 2FA
                </Button>
              )}
              {user?.twoFactorEnabled && !disableTwoFaOpen && (
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => {
                    setDisableTwoFaOpen(true);
                    setTwoFaPassword('');
                  }}
                >
                  Disable 2FA
                </Button>
              )}
            </div>
            {twoFaQr && (
              <div className="space-y-3 border-t border-separator-border pt-3">
                <img src={twoFaQr} alt="Scan with authenticator app" className="mx-auto h-40 w-40 rounded-[12px] bg-white p-2" />
                <Input
                  label="Enter 6-digit code from app"
                  inputMode="numeric"
                  maxLength={6}
                  value={twoFaCode}
                  onChange={(e) => setTwoFaCode(e.target.value)}
                />
                <div className="flex gap-2">
                  <Button size="sm" loading={twoFaBusy} onClick={enable2FA}>
                    Verify &amp; Enable
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={twoFaBusy}
                    onClick={() => {
                      setTwoFaQr(null);
                      setTwoFaCode('');
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            )}
            {user?.twoFactorEnabled && disableTwoFaOpen && (
              <form onSubmit={disable2FA} className="space-y-3 border-t border-separator-border pt-3">
                <Input
                  label="Confirm Admin Password"
                  type="password"
                  placeholder="Enter your admin password"
                  value={twoFaPassword}
                  onChange={(e) => setTwoFaPassword(e.target.value)}
                  required
                />
                <div className="flex gap-2">
                  <Button type="submit" size="sm" variant="danger" loading={twoFaBusy}>
                    Confirm Disable 2FA
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={twoFaBusy}
                    onClick={() => {
                      setDisableTwoFaOpen(false);
                      setTwoFaPassword('');
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            )}
          </Card>

          <SessionsCard />
        </div>

        <div className="stagger-grid space-y-4 lg:col-span-5">
          <div className="fintech-black-card rounded-2xl p-5 shadow-md">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-white/65">
                  Admin Profile
                </p>
                <p className="font-display mt-1 truncate text-[20px] font-semibold text-white">
                  {user?.name || 'Administrator'}
                </p>
                <p className="mt-0.5 truncate text-[12px] text-white/70">
                  @{user?.username} · Super Admin
                </p>
              </div>
              <StatusDot tone={user?.twoFactorEnabled ? 'green' : 'orange'} className="text-[11.5px] text-white">
                {user?.twoFactorEnabled ? '2FA On' : '2FA Off'}
              </StatusDot>
            </div>
          </div>

          <PushOptInCard />

          <CustomerQrShareCard />
        </div>
      </div>

      <button
        type="button"
        onClick={() => void logout()}
        className="flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-border-default bg-[var(--fintech-surface)] text-body-semibold text-[#dc2626] shadow-[var(--fintech-card-shadow)] transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring dark:text-[#f87171] lg:hidden cursor-pointer"
      >
        <RiLogoutBoxRLine className="h-4 w-4" />
        <span>Sign Out</span>
      </button>
    </div>
  );
}
