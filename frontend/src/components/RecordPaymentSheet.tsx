import { useEffect, useState } from 'react';
import {
  PAYMENT_METHOD_LABELS,
  rupeesToPaise,
  type PaymentMethod,
} from '@kalaa/shared';
import { useCachedQuery } from '@/hooks/use-cached-query';
import { invalidateCache } from '@/lib/cache';
import { apiRequest } from '@/lib/api';
import { useApp } from '@/contexts/AppContext';
import {
  Button,
  Input,
  Money,
  Sheet,
  Textarea,
  formatDateShort,
} from '@/components/ui';
import { Select as BoardSelect, SelectItem } from '@/components/base/select/select';
import { cx } from '@/utils/cx';

export interface RecordPaymentCustomerOption {
  _id: string;
  name: string;
  companyName: string;
  cachedOutstandingPaise?: number;
}

/**
 * Shared single-screen Record Payment right-side drawer used from both the
 * Admin Dashboard quick action and the Payments & Ledger page.
 * Renders tailored compact mobile (`lg:hidden`) and spacious desktop (`hidden lg:block`) layouts.
 */
export function RecordPaymentSheet({
  open,
  onClose,
  initialCustomerId = '',
  initialAmountRupees = '',
  customers: providedCustomers,
  onSuccess,
}: {
  open: boolean;
  onClose: () => void;
  initialCustomerId?: string;
  initialAmountRupees?: string;
  customers?: RecordPaymentCustomerOption[];
  onSuccess?: () => void;
}) {
  const { toast } = useApp();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    customerId: '',
    amountRupees: '',
    method: 'UPI' as PaymentMethod,
    reference: '',
    paymentDate: new Date().toISOString().slice(0, 10),
    notes: '',
  });

  const { data: fetchedCustomers = [] } = useCachedQuery<RecordPaymentCustomerOption[]>(
    open && !providedCustomers ? 'admin:approved-customers-list' : null,
    () => apiRequest<RecordPaymentCustomerOption[]>('/api/v1/customers?status=APPROVED'),
    {
      onError: (err) => toast(err.message, 'error'),
    },
  );

  const customerList = providedCustomers ?? fetchedCustomers;
  const selectedCustomer = customerList.find((c) => c._id === form.customerId);

  useEffect(() => {
    if (!open) return;
    setError('');
    setForm({
      customerId: initialCustomerId || customerList[0]?._id || '',
      amountRupees: initialAmountRupees,
      method: 'UPI',
      reference: '',
      paymentDate: new Date().toISOString().slice(0, 10),
      notes: '',
    });
  }, [open, initialCustomerId, initialAmountRupees]);

  useEffect(() => {
    if (!open || form.customerId || customerList.length === 0) return;
    setForm((prev) => ({
      ...prev,
      customerId: initialCustomerId || customerList[0]?._id || '',
    }));
  }, [open, form.customerId, customerList, initialCustomerId]);

  const handleCustomerSelect = (key: React.Key | null) => {
    if (key == null) return;
    setForm((prev) => ({ ...prev, customerId: String(key) }));
    if (error) setError('');
  };

  const handleAmountChange = (value: string) => {
    setForm((prev) => ({ ...prev, amountRupees: value }));
    if (error) setError('');
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (busy) return;
    if (!form.customerId) {
      setError('Select a customer first');
      return;
    }
    const amt = Number(form.amountRupees);
    if (!Number.isFinite(amt) || amt <= 0) {
      setError('Enter a valid amount greater than ₹0');
      return;
    }
    setError('');
    setBusy(true);
    try {
      await apiRequest('/api/v1/finance/payments', {
        method: 'POST',
        idempotencyKey: crypto.randomUUID(),
        body: JSON.stringify({
          customerId: form.customerId,
          amountPaise: rupeesToPaise(amt),
          method: form.method,
          reference: form.reference,
          paymentDate: form.paymentDate,
          notes: form.notes,
        }),
      });
      invalidateCache('admin:finance');
      invalidateCache('admin:payments:');
      invalidateCache('admin:dashboard');
      invalidateCache('admin:customers:');
      invalidateCache('admin:orders:');
      toast('Payment recorded & ledger updated', 'success');
      onClose();
      onSuccess?.();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const renderCustomerSelect = () => (
    <BoardSelect
      label={<span className="block truncate text-footnote-medium text-text-secondary">Customer</span>}
      placeholder={customerList.length === 0 ? 'Loading customers…' : 'Select customer'}
      selectedKey={form.customerId || null}
      onSelectionChange={handleCustomerSelect}
      className="gap-1.5"
      triggerClassName="h-10 min-h-[40px] rounded-xl border-border-default bg-[var(--fintech-surface-soft)] px-3.5 text-body-regular shadow-none hover:border-border-focus hover:bg-[var(--fintech-surface-soft)]"
    >
      {customerList.map((c) => (
        <SelectItem key={c._id} id={c._id} textValue={`${c.companyName} (${c.name})`}>
          <span className="truncate font-medium text-text-primary">{c.companyName}</span>
          <span className="truncate text-caption-1-regular text-text-secondary">({c.name})</span>
        </SelectItem>
      ))}
    </BoardSelect>
  );

  const renderSummaryCard = (compact: boolean) => (
    <label
      className={cx(
        'fintech-black-card block cursor-text rounded-2xl shadow-md transition-shadow focus-within:ring-2 focus-within:ring-white/35',
        compact ? 'p-3.5' : 'p-5',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11.5px] font-medium text-white/70">Amount Received (₹)</span>
        <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-white">
          {PAYMENT_METHOD_LABELS[form.method]}
        </span>
      </div>

      <div className={cx('flex items-baseline gap-1.5', compact ? 'mt-2' : 'mt-2.5')}>
        <span
          className={cx(
            'font-display font-semibold leading-none text-white/75 select-none',
            compact ? 'text-[22px]' : 'text-[28px]',
          )}
        >
          ₹
        </span>
        <input
          type="number"
          inputMode="decimal"
          step="0.01"
          min={0.01}
          placeholder="0.00"
          aria-label="Amount Received (₹)"
          value={form.amountRupees}
          onChange={(e) => handleAmountChange(e.target.value)}
          required
          className={cx(
            'font-display w-full min-w-0 bg-transparent font-semibold leading-none tracking-[-0.025em] text-white placeholder:text-white/35 outline-none tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none',
            compact ? 'text-[26px]' : 'text-[32px]',
          )}
        />
      </div>

      <div
        className={cx(
          'flex items-center justify-between gap-3 border-t border-white/12 text-white/75',
          compact ? 'mt-2.5 pt-2 text-[11px]' : 'mt-3 pt-2.5 text-[11.5px]',
        )}
      >
        <span className="min-w-0 truncate font-medium text-white/90">
          {selectedCustomer ? `${selectedCustomer.companyName} (${selectedCustomer.name})` : 'Select a customer'}
        </span>
        <span className="shrink-0 tabular-nums">
          {typeof selectedCustomer?.cachedOutstandingPaise === 'number' ? (
            <>
              Due <Money paise={Math.max(0, selectedCustomer.cachedOutstandingPaise)} compact />
            </>
          ) : (
            formatDateShort(form.paymentDate)
          )}
        </span>
      </div>
    </label>
  );

  const renderMethodPills = (compact: boolean) => (
    <div
      className={compact ? 'no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5' : 'flex flex-wrap gap-1.5'}
      role="group"
      aria-label="Payment method"
    >
      {Object.entries(PAYMENT_METHOD_LABELS).map(([key, label]) => {
        const active = form.method === key;
        return (
          <button
            key={key}
            type="button"
            onClick={() => setForm((prev) => ({ ...prev, method: key as PaymentMethod }))}
            className={cx(
              'inline-flex h-8 shrink-0 items-center rounded-full px-3 text-caption-1-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring cursor-pointer',
              active
                ? 'fintech-black-card text-white shadow-xs'
                : 'border border-border-default bg-[var(--fintech-surface-soft)] text-text-secondary hover:border-border-strong hover:text-text-primary',
            )}
          >
            {label}
          </button>
        );
      })}
    </div>
  );

  const errorBanner = error ? (
    <div
      role="alert"
      className="rounded-2xl bg-status-rose-background px-3.5 py-2.5 text-[12.5px] font-medium text-status-rose-text lg:px-4 lg:py-3 lg:text-[13px]"
    >
      {error}
    </div>
  ) : null;

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Record Payment"
      subtitle="Post a payment entry to the customer ledger"
      footer={
        <div className="flex items-center justify-between gap-2.5">
          <Button type="button" variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button
            type="button"
            loading={busy}
            onClick={() => void handleSubmit()}
            className="flex-1 sm:flex-none sm:min-w-[160px]"
          >
            Save Payment
          </Button>
        </div>
      }
    >
      <form onSubmit={(e) => void handleSubmit(e)} noValidate>
        {/* MOBILE LAYOUT: Compact native-feel stack without oversized outer cards */}
        <div className="space-y-3 lg:hidden">
          {renderCustomerSelect()}
          {renderSummaryCard(true)}
          {errorBanner}
          <div>
            <span className="mb-1.5 block text-footnote-medium text-text-secondary">Method</span>
            {renderMethodPills(true)}
          </div>
          <section className="space-y-2.5 rounded-2xl border border-border-default bg-[var(--fintech-surface)] p-3.5 shadow-[var(--fintech-card-shadow)]">
            <div className="grid grid-cols-2 gap-2.5">
              <Input
                label="Date"
                type="date"
                value={form.paymentDate}
                onChange={(e) => setForm((prev) => ({ ...prev, paymentDate: e.target.value }))}
                required
              />
              <Input
                label="Reference"
                placeholder="UTR / Ref #"
                value={form.reference}
                onChange={(e) => setForm((prev) => ({ ...prev, reference: e.target.value }))}
              />
            </div>
            <Textarea
              label="Notes (optional)"
              placeholder="Payment remarks..."
              value={form.notes}
              onChange={(e) => setForm((prev) => ({ ...prev, notes: e.target.value }))}
              className="min-h-[56px] p-2.5"
            />
          </section>
        </div>

        {/* DESKTOP LAYOUT: Dashboard-matched grouped card workspace */}
        <div className="hidden space-y-4 lg:block">
          <section className="rounded-2xl border border-border-default bg-[var(--fintech-surface)] p-4 shadow-[var(--fintech-card-shadow)]">
            {renderCustomerSelect()}
          </section>

          {renderSummaryCard(false)}
          {errorBanner}

          <section className="space-y-3.5 rounded-2xl border border-border-default bg-[var(--fintech-surface)] p-4 shadow-[var(--fintech-card-shadow)]">
            <h3 className="text-[14px] font-semibold text-text-primary">Payment Details</h3>

            <div>
              <span className="mb-1.5 block text-footnote-medium text-text-secondary">Method</span>
              {renderMethodPills(false)}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Payment Date"
                type="date"
                value={form.paymentDate}
                onChange={(e) => setForm((prev) => ({ ...prev, paymentDate: e.target.value }))}
                required
              />
              <Input
                label="Transaction Reference (optional)"
                placeholder="UTR / Cheque # / Ref"
                value={form.reference}
                onChange={(e) => setForm((prev) => ({ ...prev, reference: e.target.value }))}
              />
            </div>

            <Textarea
              label="Notes (optional)"
              placeholder="Payment remarks or invoice reference..."
              value={form.notes}
              onChange={(e) => setForm((prev) => ({ ...prev, notes: e.target.value }))}
            />
          </section>
        </div>
      </form>
    </Sheet>
  );
}
