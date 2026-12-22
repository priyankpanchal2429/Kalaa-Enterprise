import { useState } from 'react';
import {
  RiDownloadLine,
  RiFileList3Line,
  RiMessage3Line,
  RiSendPlaneLine,
} from '@remixicon/react';
import { ApiError, apiRequest, downloadAuthorizedFile, saveBlobAsFile } from '@/lib/api';
import { buildLedgerStatementPdfBlob } from '@/lib/pdfFallback';
import { useApp } from '@/contexts/AppContext';
import { Button, Input, Money, Sheet, Textarea } from './ui';
import {
  LedgerStatementSheet,
  type LedgerStatementEntry,
} from './LedgerStatementSheet';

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
 * Reusable Admin modal sheet to preview or send a customer's account ledger via In-App/Push alert,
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
  const [busyAction, setBusyAction] = useState<'IN_APP' | 'WHATSAPP' | 'PDF' | 'VIEW' | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewEntries, setPreviewEntries] = useState<LedgerStatementEntry[]>([]);

  const handleClose = () => {
    setFromDate('');
    setToDate('');
    setNote('');
    setPreviewOpen(false);
    setPreviewEntries([]);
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
    if (!target || busyAction) return;
    setBusyAction(channel);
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
      setBusyAction(null);
    }
  };

  const openStatementPreview = async () => {
    if (!target || busyAction) return;
    setBusyAction('VIEW');
    try {
      const resp = await apiRequest<{ entries: LedgerStatementEntry[] }>(
        `/api/v1/finance/customers/${target._id}/ledger${buildDateQuery()}`,
      );
      setPreviewEntries(resp.entries ?? []);
      setPreviewOpen(true);
    } catch (err) {
      toast((err as Error).message || 'Could not load customer statement', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const downloadPdf = async () => {
    if (!target || busyAction) return;
    setBusyAction('PDF');
    const safeCode = target.customerCode.replace(/[^a-zA-Z0-9_-]/g, '');
    const filename = `Ledger-${safeCode}.pdf`;
    try {
      try {
        await downloadAuthorizedFile(
          `/api/v1/finance/customers/${target._id}/ledger/pdf${buildDateQuery()}`,
          filename,
        );
        toast('Ledger statement PDF downloaded', 'success');
        return;
      } catch (err) {
        if (err instanceof ApiError && err.status !== 404 && err.status !== 503) {
          throw err;
        }
        const entries =
          previewEntries.length > 0
            ? previewEntries
            : (
                await apiRequest<{ entries: LedgerStatementEntry[] }>(
                  `/api/v1/finance/customers/${target._id}/ledger${buildDateQuery()}`,
                )
              ).entries ?? [];

        const blob = buildLedgerStatementPdfBlob({
          customerCode: target.customerCode,
          customerName: target.name,
          companyName: target.companyName,
          mobile: target.mobile,
          totalBilledPaise: target.cachedTotalBilledPaise,
          totalPaidPaise: target.cachedTotalPaidPaise,
          outstandingPaise: target.cachedOutstandingPaise,
          entries,
          periodLabel:
            fromDate || toDate ? `${fromDate || 'Start'} to ${toDate || 'Today'}` : 'All transactions',
        });
        await saveBlobAsFile(blob, filename);
        toast('Ledger statement PDF downloaded', 'success');
      }
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <>
      <Sheet
        open={Boolean(target) && !previewOpen}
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

            <div className="grid grid-cols-2 gap-2">
              <Input
                label="From Date"
                type="date"
                className="px-2.5 text-[13px]"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
              />
              <Input
                label="To Date"
                type="date"
                className="px-2.5 text-[13px]"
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

            <div className="grid grid-cols-2 gap-2">
              <Button
                className="w-full"
                loading={busyAction === 'IN_APP'}
                disabled={Boolean(busyAction)}
                onClick={() => void sendStatement('IN_APP')}
              >
                <RiSendPlaneLine className="h-4 w-4" /> App Alert
              </Button>
              <Button
                variant="secondary"
                className="w-full"
                loading={busyAction === 'WHATSAPP'}
                disabled={Boolean(busyAction)}
                onClick={() => void sendStatement('WHATSAPP')}
              >
                <RiMessage3Line className="h-4 w-4" /> WhatsApp
              </Button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="secondary"
                className="w-full"
                loading={busyAction === 'VIEW'}
                disabled={Boolean(busyAction)}
                onClick={() => void openStatementPreview()}
              >
                <RiFileList3Line className="h-4 w-4" /> Statement
              </Button>
              <Button
                variant="secondary"
                className="w-full"
                loading={busyAction === 'PDF'}
                disabled={Boolean(busyAction)}
                onClick={() => void downloadPdf()}
              >
                <RiDownloadLine className="h-4 w-4" /> Save PDF
              </Button>
            </div>
          </div>
        )}
      </Sheet>

      <LedgerStatementSheet
        open={previewOpen && Boolean(target)}
        onClose={() => setPreviewOpen(false)}
        customer={target}
        entries={previewEntries}
        pdfEndpoint={target ? `/api/v1/finance/customers/${target._id}/ledger/pdf` : undefined}
        initialFromDate={fromDate}
        initialToDate={toDate}
      />
    </>
  );
}
