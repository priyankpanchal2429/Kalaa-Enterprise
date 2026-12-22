import { useState } from 'react';
import { RiDownloadLine, RiMessage3Line, RiSendPlaneLine } from '@remixicon/react';
import { apiRequest, downloadAuthorizedFile } from '@/lib/api';
import { useApp } from '@/contexts/AppContext';
import { Button, Input, Money, Sheet, Textarea } from './ui';

export interface LedgerCustomerTarget {
  _id: string;
  customerCode: string;
  name: string;
  companyName: string;
  mobile: string;
  cachedTotalBilledPaise: number;
  cachedTotalPaidPaise: number;
  cachedOutstandingPaise: number;
}

/**
 * Reusable Admin modal sheet to send a customer's account ledger via In-App/Push alert,
 * pre-formatted WhatsApp summary, or downloadable PDF statement.
 */
export function SendLedgerSheet({
  target,
  onClose,
}: {
  target: LedgerCustomerTarget | null;
  onClose: () => void;
}) {
  const { toast } = useApp();
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [note, setNote] = useState('');
  const [busyChannel, setBusyChannel] = useState<'IN_APP' | 'WHATSAPP' | 'PDF' | null>(null);

  const handleClose = () => {
    setFromDate('');
    setToDate('');
    setNote('');
    onClose();
  };

  const buildDateQuery = () => {
    const params = new URLSearchParams();
    if (fromDate) params.set('fromDate', fromDate);
    if (toDate) params.set('toDate', toDate);
    const qs = params.toString();
    return qs ? `?${qs}` : '';
  };

  const sendStatement = async (channel: 'IN_APP' | 'WHATSAPP') => {
    if (!target || busyChannel) return;
    setBusyChannel(channel);
    try {
      const resp = await apiRequest<{ whatsappUrl: string }>(
        `/api/v1/finance/customers/${target._id}/ledger/send`,
        {
          method: 'POST',
          body: JSON.stringify({
            fromDate: fromDate || undefined,
            toDate: toDate || undefined,
            note: note.trim() || undefined,
            channel,
          }),
        },
      );
      if (channel === 'WHATSAPP') {
        window.open(resp.whatsappUrl, '_blank', 'noopener,noreferrer');
        toast('Ledger ready to send on WhatsApp', 'success');
      } else {
        toast(`Ledger sent to ${target.companyName} via App & Push`, 'success');
      }
      handleClose();
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBusyChannel(null);
    }
  };

  const downloadPdf = async () => {
    if (!target || busyChannel) return;
    setBusyChannel('PDF');
    try {
      const safeCode = target.customerCode.replace(/[^a-zA-Z0-9_-]/g, '');
      await downloadAuthorizedFile(
        `/api/v1/finance/customers/${target._id}/ledger/pdf${buildDateQuery()}`,
        `Ledger-${safeCode}.pdf`,
      );
      toast('Ledger statement PDF downloaded', 'success');
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBusyChannel(null);
    }
  };

  return (
    <Sheet
      open={Boolean(target)}
      onClose={handleClose}
      title={target ? `Send Ledger — ${target.companyName}` : 'Send Ledger'}
    >
      {target && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2 rounded-2xl bg-[var(--fintech-surface-soft)] p-3.5 text-[12px]">
            <div>
              <span className="text-text-secondary">Billed</span>
              <p className="mt-0.5 font-semibold text-text-primary">
                <Money paise={target.cachedTotalBilledPaise} compact />
              </p>
            </div>
            <div>
              <span className="text-text-secondary">Paid</span>
              <p className="mt-0.5 font-semibold text-text-primary">
                <Money paise={target.cachedTotalPaidPaise} compact />
              </p>
            </div>
            <div className="text-right">
              <span className="text-text-secondary">Due</span>
              <p
                className={`mt-0.5 font-semibold ${
                  target.cachedOutstandingPaise > 0
                    ? 'text-[#dc2626] dark:text-[#f87171]'
                    : 'text-text-primary'
                }`}
              >
                <Money paise={Math.max(0, target.cachedOutstandingPaise)} compact />
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="From Date (optional)"
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
            />
            <Input
              label="To Date (optional)"
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
            />
          </div>

          <Textarea
            label="Message Note (optional)"
            placeholder="e.g. Monthly statement for reconciliation"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Button
              loading={busyChannel === 'IN_APP'}
              disabled={Boolean(busyChannel)}
              onClick={() => void sendStatement('IN_APP')}
            >
              <RiSendPlaneLine className="h-4 w-4" /> Send App Alert
            </Button>
            <Button
              variant="secondary"
              loading={busyChannel === 'WHATSAPP'}
              disabled={Boolean(busyChannel)}
              onClick={() => void sendStatement('WHATSAPP')}
            >
              <RiMessage3Line className="h-4 w-4" /> WhatsApp + Log
            </Button>
          </div>

          <Button
            variant="secondary"
            className="w-full"
            loading={busyChannel === 'PDF'}
            disabled={Boolean(busyChannel)}
            onClick={() => void downloadPdf()}
          >
            <RiDownloadLine className="h-4 w-4" /> Download Ledger PDF
          </Button>
        </div>
      )}
    </Sheet>
  );
}
