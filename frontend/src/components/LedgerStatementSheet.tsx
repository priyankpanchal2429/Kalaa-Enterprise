import { useEffect, useMemo, useState } from 'react';
import { RiDownloadLine, RiPrinterLine } from '@remixicon/react';
import { ApiError, downloadAuthorizedFile, saveBlobAsFile } from '@/lib/api';
import { buildLedgerStatementPdfBlob } from '@/lib/pdfFallback';
import { useApp } from '@/contexts/AppContext';
import { Button, Input, Money, PageLoader, Sheet } from './ui';

export interface LedgerStatementCustomer {
  customerCode: string;
  name: string;
  companyName: string;
  mobile: string;
  cachedTotalBilledPaise: number;
  cachedTotalPaidPaise: number;
  cachedOutstandingPaise: number;
}

export interface LedgerStatementEntry {
  _id: string;
  refNumber: string;
  description: string;
  debitPaise: number;
  creditPaise: number;
  runningBalancePaise: number;
  entryDate: string;
}

/**
 * Shared in-app Account Ledger Statement sheet used on both Customer and Admin portals.
 * Displays full formatted summary & transactions on screen, with Print and PDF download (server + offline fallback).
 */
export function LedgerStatementSheet({
  open,
  onClose,
  customer,
  entries,
  loading = false,
  sellerName = 'Kalaa Enterprise',
  pdfEndpoint,
  filename,
  initialFromDate = '',
  initialToDate = '',
}: {
  open: boolean;
  onClose: () => void;
  customer: LedgerStatementCustomer | null;
  entries: LedgerStatementEntry[];
  loading?: boolean;
  sellerName?: string;
  pdfEndpoint?: string;
  filename?: string;
  initialFromDate?: string;
  initialToDate?: string;
}) {
  const { toast } = useApp();
  const [fromDate, setFromDate] = useState(initialFromDate);
  const [toDate, setToDate] = useState(initialToDate);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (open) {
      setFromDate(initialFromDate);
      setToDate(initialToDate);
    }
  }, [open, initialFromDate, initialToDate, customer?.customerCode]);

  const filteredEntries = useMemo(() => {
    const startMs = fromDate ? new Date(`${fromDate}T00:00:00.000Z`).getTime() : null;
    const endMs = toDate ? new Date(`${toDate}T23:59:59.999Z`).getTime() : null;
    return entries
      .filter((e) => {
        const ts = new Date(e.entryDate).getTime();
        if (startMs !== null && ts < startMs) return false;
        if (endMs !== null && ts > endMs) return false;
        return true;
      })
      .sort((a, b) => new Date(a.entryDate).getTime() - new Date(b.entryDate).getTime());
  }, [entries, fromDate, toDate]);

  const safeCode = (customer?.customerCode ?? 'STATEMENT').replace(/[^a-zA-Z0-9_-]/g, '');
  const resolvedFilename = filename ?? `Ledger-${safeCode}.pdf`;
  const periodLabel =
    fromDate || toDate ? `${fromDate || 'Start'} to ${toDate || 'Today'}` : 'All transactions';

  const handleDownloadPdf = async () => {
    if (!customer || downloading) return;
    setDownloading(true);
    try {
      if (pdfEndpoint) {
        const params = new URLSearchParams();
        if (fromDate) params.set('fromDate', fromDate);
        if (toDate) params.set('toDate', toDate);
        const qs = params.toString();
        try {
          await downloadAuthorizedFile(
            `${pdfEndpoint}${qs ? `?${qs}` : ''}`,
            resolvedFilename,
          );
          toast('Ledger statement PDF downloaded', 'success');
          return;
        } catch (err) {
          // Only fall back to browser-generated PDF when offline or server endpoint is not yet deployed (404)
          if (err instanceof ApiError && err.status !== 404 && err.status !== 503) {
            throw err;
          }
        }
      }

      const blob = buildLedgerStatementPdfBlob({
        sellerName,
        customerCode: customer.customerCode,
        customerName: customer.name,
        companyName: customer.companyName,
        mobile: customer.mobile,
        totalBilledPaise: customer.cachedTotalBilledPaise,
        totalPaidPaise: customer.cachedTotalPaidPaise,
        outstandingPaise: customer.cachedOutstandingPaise,
        entries: filteredEntries,
        periodLabel,
      });
      await saveBlobAsFile(blob, resolvedFilename);
      toast('Ledger statement PDF downloaded', 'success');
    } catch (err) {
      toast((err as Error).message || 'Could not generate PDF', 'error');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      size="lg"
      title="Account Statement"
      footer={
        customer ? (
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              className="hidden flex-1 sm:inline-flex"
              onClick={() => window.print()}
            >
              <RiPrinterLine className="h-4 w-4" /> Print
            </Button>
            <Button
              type="button"
              className="w-full sm:flex-1"
              loading={downloading}
              onClick={() => void handleDownloadPdf()}
            >
              <RiDownloadLine className="h-4 w-4" /> Download PDF
            </Button>
          </div>
        ) : undefined
      }
    >
      {loading && !customer ? (
        <PageLoader />
      ) : customer ? (
        <div className="space-y-3.5">
          {/* Header Block */}
          <div className="space-y-2 rounded-2xl bg-[var(--fintech-surface-soft)] p-3.5 sm:p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10.5px] font-semibold uppercase tracking-wider text-text-tertiary">
                  {sellerName}
                </p>
                <p className="mt-0.5 truncate text-[15px] font-semibold text-text-primary sm:text-[16px]">
                  {customer.companyName}
                </p>
                <p className="truncate text-[12px] text-text-secondary">
                  {customer.name}
                  {customer.mobile ? ` · ${customer.mobile}` : ''}
                </p>
              </div>
              <span className="doc-code shrink-0 rounded-full bg-[var(--fintech-surface)] px-2.5 py-1 text-[11px] font-semibold text-text-primary">
                {customer.customerCode}
              </span>
            </div>
            <div className="flex items-center justify-between border-t border-separator-border pt-2 text-[11px] text-text-tertiary">
              <span>{periodLabel}</span>
              <span className="tabular-nums">
                {filteredEntries.length} entr{filteredEntries.length === 1 ? 'y' : 'ies'}
              </span>
            </div>
          </div>

          {/* 3-Column Financial Totals */}
          <div className="grid grid-cols-3 gap-2 rounded-2xl border border-border-default bg-[var(--fintech-surface)] p-3 text-center sm:p-4">
            <div className="min-w-0">
              <p className="text-[10.5px] font-medium text-text-secondary">Total Billed</p>
              <p className="mt-0.5 text-[13.5px] font-bold text-text-primary tabular-nums sm:text-[15px]">
                <Money paise={customer.cachedTotalBilledPaise} compact />
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-[10.5px] font-medium text-text-secondary">Total Paid</p>
              <p className="mt-0.5 text-[13.5px] font-bold text-status-lime-text tabular-nums sm:text-[15px]">
                <Money paise={customer.cachedTotalPaidPaise} compact />
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-[10.5px] font-medium text-text-secondary">Outstanding</p>
              <p
                className={`mt-0.5 text-[13.5px] font-bold tabular-nums sm:text-[15px] ${
                  customer.cachedOutstandingPaise > 0
                    ? 'text-[#dc2626] dark:text-[#f87171]'
                    : 'text-text-primary'
                }`}
              >
                <Money paise={Math.max(0, customer.cachedOutstandingPaise)} compact />
              </p>
            </div>
          </div>

          {/* Date Filter */}
          <div className="space-y-1.5">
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
            {(fromDate || toDate) && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setFromDate('');
                    setToDate('');
                  }}
                  className="text-[11.5px] font-medium text-text-secondary underline-offset-2 hover:text-text-primary hover:underline cursor-pointer"
                >
                  Clear date filter
                </button>
              </div>
            )}
          </div>

          {/* Entries */}
          {loading ? (
            <PageLoader />
          ) : filteredEntries.length === 0 ? (
            <div className="rounded-2xl bg-[var(--fintech-surface-soft)] px-4 py-7 text-center text-[13px] text-text-secondary">
              No transactions recorded in this period.
            </div>
          ) : (
            <>
              <div className="divide-y divide-separator-border overflow-hidden rounded-2xl border border-border-default bg-[var(--fintech-surface)] sm:hidden">
                {filteredEntries.map((entry) => (
                  <div key={entry._id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13.5px] font-semibold text-text-primary">
                        {entry.description}
                      </p>
                      <p className="doc-code mt-0.5 truncate text-[11px] text-text-secondary">
                        {new Date(entry.entryDate).toLocaleDateString('en-IN')} · {entry.refNumber}
                      </p>
                    </div>
                    <div className="shrink-0 text-right tabular-nums">
                      {entry.debitPaise > 0 ? (
                        <p className="text-[13.5px] font-semibold text-[#dc2626] dark:text-[#f87171]">
                          +<Money paise={entry.debitPaise} />
                        </p>
                      ) : (
                        <p className="text-[13.5px] font-semibold text-status-lime-text">
                          -<Money paise={entry.creditPaise} />
                        </p>
                      )}
                      <p className="mt-0.5 text-[11px] text-text-secondary">
                        Bal: <Money paise={entry.runningBalancePaise} />
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="hidden overflow-hidden rounded-2xl border border-border-default bg-[var(--fintech-surface)] sm:block">
                <table className="w-full text-left text-[12.5px]">
                  <thead className="border-b border-border-default bg-[var(--fintech-surface-soft)] text-[11px] font-semibold text-text-tertiary">
                    <tr>
                      <th className="px-3.5 py-2.5">Date</th>
                      <th className="px-3.5 py-2.5">Ref #</th>
                      <th className="px-3.5 py-2.5">Description</th>
                      <th className="px-3.5 py-2.5 text-right">Debit / Credit</th>
                      <th className="px-3.5 py-2.5 text-right">Balance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-separator-border">
                    {filteredEntries.map((entry) => (
                      <tr key={entry._id}>
                        <td className="px-3.5 py-2.5 text-text-secondary tabular-nums">
                          {new Date(entry.entryDate).toLocaleDateString('en-IN')}
                        </td>
                        <td className="doc-code px-3.5 py-2.5 font-semibold text-text-primary">
                          {entry.refNumber}
                        </td>
                        <td className="px-3.5 py-2.5 text-text-primary">{entry.description}</td>
                        <td className="px-3.5 py-2.5 text-right font-semibold tabular-nums">
                          {entry.debitPaise > 0 ? (
                            <span className="text-[#dc2626] dark:text-[#f87171]">
                              +<Money paise={entry.debitPaise} />
                            </span>
                          ) : (
                            <span className="text-status-lime-text">
                              -<Money paise={entry.creditPaise} />
                            </span>
                          )}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-semibold tabular-nums">
                          <Money paise={entry.runningBalancePaise} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      ) : null}
    </Sheet>
  );
}
