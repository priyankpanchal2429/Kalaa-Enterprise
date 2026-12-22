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
  Select,
  Sheet,
  StepProgress,
  Textarea,
} from '@/components/ui';

export interface RecordPaymentCustomerOption {
  _id: string;
  name: string;
  companyName: string;
}

/**
 * Shared 2-step Record Payment right-side drawer used from both the Admin
 * Dashboard quick action and the Payments & Ledger page.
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
  const [step, setStep] = useState(0);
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

  useEffect(() => {
    if (!open) return;
    setStep(0);
    setError('');
    setForm((prev) => ({
      ...prev,
      customerId: initialCustomerId || prev.customerId || customerList[0]?._id || '',
      amountRupees: initialAmountRupees,
      paymentDate: new Date().toISOString().slice(0, 10),
      reference: '',
      notes: '',
    }));
  }, [open, initialCustomerId, initialAmountRupees]);

  useEffect(() => {
    if (!open || form.customerId || customerList.length === 0) return;
    setForm((prev) => ({
      ...prev,
      customerId: initialCustomerId || customerList[0]?._id || '',
    }));
  }, [open, form.customerId, customerList, initialCustomerId]);

  const handleNext = () => {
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
    setStep(1);
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (busy) return;
    if (!form.customerId) {
      setError('Select a customer first');
      setStep(0);
      return;
    }
    const amt = Number(form.amountRupees);
    if (!Number.isFinite(amt) || amt <= 0) {
      setError('Enter a valid amount greater than ₹0');
      setStep(0);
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

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Record Payment"
      subtitle="Post a payment to a customer ledger"
      footer={
        <div className="flex items-center justify-between gap-2.5">
          {step > 0 ? (
            <Button type="button" variant="secondary" onClick={() => setStep(0)} disabled={busy}>
              Back
            </Button>
          ) : (
            <Button type="button" variant="secondary" onClick={onClose} disabled={busy}>
              Cancel
            </Button>
          )}
          {step === 0 ? (
            <Button type="button" onClick={handleNext} className="flex-1 sm:flex-none sm:min-w-[140px]">
              Continue
            </Button>
          ) : (
            <Button
              type="button"
              loading={busy}
              onClick={() => void handleSubmit()}
              className="flex-1 sm:flex-none sm:min-w-[160px]"
            >
              Save Payment
            </Button>
          )}
        </div>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (step === 0) handleNext();
          else void handleSubmit();
        }}
        noValidate
        className="space-y-3.5"
      >
        <StepProgress
          steps={['Customer & Amount', 'Method & Details']}
          currentStep={step}
          onSelectStep={setStep}
        />

        {error && (
          <div
            role="alert"
            className="rounded-xl bg-status-rose-background px-3.5 py-2.5 text-[13px] font-medium text-status-rose-text"
          >
            {error}
          </div>
        )}

        {step === 0 && (
          <>
            <Select
              label="Customer"
              value={form.customerId}
              onChange={(e) => {
                setForm({ ...form, customerId: e.target.value });
                if (error) setError('');
              }}
              required
            >
              <option value="">Select customer</option>
              {customerList.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.companyName} ({c.name})
                </option>
              ))}
            </Select>
            <Input
              label="Amount Received (₹)"
              type="number"
              step="0.01"
              min={0.01}
              placeholder="0.00"
              value={form.amountRupees}
              onChange={(e) => {
                setForm({ ...form, amountRupees: e.target.value });
                if (error) setError('');
              }}
              required
            />
          </>
        )}

        {step === 1 && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Select
                label="Method"
                value={form.method}
                onChange={(e) => setForm({ ...form, method: e.target.value as PaymentMethod })}
              >
                {Object.entries(PAYMENT_METHOD_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </Select>
              <Input
                label="Payment Date"
                type="date"
                value={form.paymentDate}
                onChange={(e) => setForm({ ...form, paymentDate: e.target.value })}
                required
              />
            </div>
            <Input
              label="Transaction Reference (optional)"
              placeholder="UTR / Cheque # / Ref"
              value={form.reference}
              onChange={(e) => setForm({ ...form, reference: e.target.value })}
            />
            <Textarea
              label="Notes"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </>
        )}
      </form>
    </Sheet>
  );
}
