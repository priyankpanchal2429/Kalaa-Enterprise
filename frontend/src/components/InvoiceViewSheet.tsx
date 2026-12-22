import { useEffect, useState } from 'react';
import { RiDownloadLine, RiFileTextLine, RiPrinterLine } from '@remixicon/react';
import {
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  type OrderStatus,
  type PaymentStatus,
} from '@kalaa/shared';
import { ApiError, apiRequest, downloadAuthorizedFile } from '@/lib/api';
import { useApp } from '@/contexts/AppContext';
import { Badge, Button, Money, PageLoader, Sheet, orderStatusTone } from './ui';

export interface InvoiceViewDto {
  _id: string;
  invoiceNumber: string;
  orderId?: string;
  sellerSnapshot: {
    companyName: string;
    address: string;
    mobile: string;
    gstNumber: string;
  };
  buyerSnapshot: {
    customerCode: string;
    name: string;
    companyName: string;
    mobile: string;
    address: string;
    gstNumber: string;
  };
  lines: Array<{
    name: string;
    sku: string;
    variantLabel?: string;
    unit: string;
    quantity: number;
    unitPricePaise: number;
    lineTotalPaise: number;
  }>;
  subtotalPaise: number;
  gstRateBps: number;
  gstPaise: number;
  grandTotalPaise: number;
  amountPaidPaise: number;
  outstandingPaise: number;
  status: string;
  notes: string;
  issuedAt: string;
}

export interface InvoiceFallbackMeta {
  invoiceNumber: string;
  orderNumber: string;
  status?: string;
  paymentStatus?: string;
  issuedAt?: string;
  subtotalPaise: number;
  gstPaise: number;
  totalPaise: number;
  outstandingPaise?: number;
  customerSnapshot?: {
    name: string;
    companyName: string;
    mobile?: string;
    customerCode?: string;
  };
  items?: Array<{
    productSnapshot: { name: string; variantLabel?: string; unit: string; sku?: string };
    orderedQty: number;
    unitPricePaise: number;
    lineTotalPaise: number;
  }>;
}

/**
 * Shared in-app Tax Invoice viewer sheet for both Customer and Admin order detail screens.
 * Fetches the full immutable invoice document and falls back gracefully if needed.
 */
export function InvoiceViewSheet({
  invoiceId,
  fallback,
  onClose,
}: {
  invoiceId: string | null;
  fallback?: InvoiceFallbackMeta;
  onClose: () => void;
}) {
  const { toast } = useApp();
  const [invoice, setInvoice] = useState<InvoiceViewDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (!invoiceId) {
      setInvoice(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    apiRequest<InvoiceViewDto>(`/api/v1/finance/invoices/${invoiceId}`)
      .then((data) => {
        if (!cancelled) setInvoice(data);
      })
      .catch((err) => {
        if (!cancelled && !(err instanceof ApiError && err.status === 404)) {
          toast((err as Error).message || 'Could not load invoice details', 'error');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [invoiceId, toast]);

  const resolvedNumber = invoice?.invoiceNumber ?? fallback?.invoiceNumber ?? 'Invoice';
  const resolvedIssuedAt = invoice?.issuedAt ?? fallback?.issuedAt;
  const seller = invoice?.sellerSnapshot ?? {
    companyName: 'Kalaa Enterprise',
    address: '',
    mobile: '',
    gstNumber: '',
  };
  const buyer = invoice?.buyerSnapshot ?? {
    companyName: fallback?.customerSnapshot?.companyName ?? 'Customer',
    name: fallback?.customerSnapshot?.name ?? '',
    customerCode: fallback?.customerSnapshot?.customerCode ?? '',
    mobile: fallback?.customerSnapshot?.mobile ?? '',
    address: '',
    gstNumber: '',
  };
  const lines =
    invoice?.lines ??
    (fallback?.items ?? []).map((it) => ({
      name: it.productSnapshot.name,
      sku: it.productSnapshot.sku ?? '',
      variantLabel: it.productSnapshot.variantLabel,
      unit: it.productSnapshot.unit,
      quantity: it.orderedQty,
      unitPricePaise: it.unitPricePaise,
      lineTotalPaise: it.lineTotalPaise,
    }));
  const subtotalPaise = invoice?.subtotalPaise ?? fallback?.subtotalPaise ?? 0;
  const gstPaise = invoice?.gstPaise ?? fallback?.gstPaise ?? 0;
  const grandTotalPaise = invoice?.grandTotalPaise ?? fallback?.totalPaise ?? 0;
  const amountPaidPaise =
    invoice?.amountPaidPaise ?? Math.max(0, grandTotalPaise - (fallback?.outstandingPaise ?? 0));
  const outstandingPaise =
    invoice?.outstandingPaise ?? fallback?.outstandingPaise ?? Math.max(0, grandTotalPaise - amountPaidPaise);
  const statusLabel =
    invoice?.status ??
    (fallback?.paymentStatus
      ? (PAYMENT_STATUS_LABELS[fallback.paymentStatus as PaymentStatus] ?? fallback.paymentStatus)
      : fallback?.status
        ? (ORDER_STATUS_LABELS[fallback.status as OrderStatus] ?? fallback.status)
        : 'ISSUED');

  const handleDownload = async () => {
    if (!invoiceId || downloading) return;
    setDownloading(true);
    try {
      await downloadAuthorizedFile(
        `/api/v1/finance/invoices/${invoiceId}/pdf`,
        `${resolvedNumber}.pdf`,
      );
      toast('Invoice PDF downloaded', 'success');
    } catch (err) {
      toast((err as Error).message || 'Could not download invoice PDF', 'error');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Sheet
      open={Boolean(invoiceId)}
      onClose={onClose}
      size="lg"
      title={`Invoice · ${resolvedNumber}`}
      footer={
        invoiceId ? (
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              className="hidden sm:inline-flex sm:flex-1"
              onClick={() => window.print()}
            >
              <RiPrinterLine className="h-4 w-4" /> Print
            </Button>
            <Button
              type="button"
              className="w-full sm:flex-1"
              loading={downloading}
              onClick={() => void handleDownload()}
            >
              <RiDownloadLine className="h-4 w-4" /> Download PDF
            </Button>
          </div>
        ) : undefined
      }
    >
      {loading && !invoice && !fallback ? (
        <PageLoader />
      ) : (
        <div className="space-y-3.5">
          {/* Seller & Invoice Header */}
          <div className="rounded-2xl border border-border-default bg-[var(--fintech-surface-soft)] p-3.5 sm:p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold text-text-tertiary">
                  <RiFileTextLine className="h-3.5 w-3.5" /> Tax Invoice
                </p>
                <p className="mt-0.5 text-[15px] font-semibold text-text-primary">
                  {seller.companyName}
                </p>
                {seller.address && (
                  <p className="text-[12px] text-text-secondary">{seller.address}</p>
                )}
                {(seller.gstNumber || seller.mobile) && (
                  <p className="doc-code mt-0.5 text-[11px] text-text-secondary">
                    {seller.gstNumber ? `GSTIN ${seller.gstNumber}` : ''}
                    {seller.gstNumber && seller.mobile ? ' · ' : ''}
                    {seller.mobile ? seller.mobile : ''}
                  </p>
                )}
              </div>
              <div className="shrink-0 text-right">
                <Badge tone={orderStatusTone(statusLabel)}>{statusLabel}</Badge>
                {resolvedIssuedAt && (
                  <p className="mt-1.5 text-[11.5px] text-text-secondary tabular-nums">
                    {new Date(resolvedIssuedAt).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Buyer Details */}
          <div className="rounded-2xl border border-border-default bg-[var(--fintech-surface-soft)] p-3.5 text-[12.5px] sm:p-4">
            <p className="text-[11px] font-semibold text-text-tertiary">Bill To</p>
            <div className="mt-1 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-semibold text-text-primary">{buyer.companyName}</p>
                {buyer.name && (
                  <p className="text-text-secondary">
                    {buyer.name}
                    {buyer.mobile ? ` · ${buyer.mobile}` : ''}
                  </p>
                )}
                {buyer.address && <p className="mt-0.5 text-text-secondary">{buyer.address}</p>}
                {buyer.gstNumber && (
                  <p className="doc-code mt-0.5 text-[11px] text-text-secondary">
                    GSTIN {buyer.gstNumber}
                  </p>
                )}
              </div>
              {buyer.customerCode && (
                <span className="doc-code shrink-0 rounded-full border border-border-default bg-[var(--fintech-surface)] px-2.5 py-0.5 text-[11px] font-semibold text-text-primary">
                  {buyer.customerCode}
                </span>
              )}
            </div>
          </div>

          {/* Invoice Line Items */}
          <div className="divide-y divide-separator-border overflow-hidden rounded-2xl border border-border-default bg-[var(--fintech-surface)]">
            {lines.map((line, idx) => (
              <div
                key={`${line.name}-${idx}`}
                className="flex items-start justify-between gap-3 px-3.5 py-3 text-[13px]"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-text-primary">
                    {line.name}
                    {line.variantLabel ? ` (${line.variantLabel})` : ''}
                  </p>
                  <p className="mt-0.5 text-[11.5px] text-text-secondary tabular-nums">
                    {line.quantity} {line.unit} × <Money paise={line.unitPricePaise} />
                  </p>
                </div>
                <p className="shrink-0 font-semibold text-text-primary tabular-nums">
                  <Money paise={line.lineTotalPaise} />
                </p>
              </div>
            ))}
          </div>

          {/* Tax & Balance Summary */}
          <div className="space-y-2 rounded-2xl border border-border-default bg-[var(--fintech-surface-soft)] p-3.5 text-[13px] sm:p-4">
            <div className="flex justify-between text-text-secondary">
              <span>Subtotal</span>
              <Money paise={subtotalPaise} />
            </div>
            {gstPaise > 0 && (
              <div className="flex justify-between text-text-secondary">
                <span>
                  GST{invoice?.gstRateBps ? ` (${(invoice.gstRateBps / 100).toFixed(2).replace(/\.00$/, '')}%)` : ''}
                </span>
                <Money paise={gstPaise} />
              </div>
            )}
            <div className="flex justify-between border-t border-separator-border pt-2 text-[15px] font-bold text-text-primary">
              <span>Grand Total</span>
              <Money paise={grandTotalPaise} />
            </div>
            <div className="flex justify-between text-[12.5px] text-status-lime-text">
              <span>Amount Paid</span>
              <Money paise={amountPaidPaise} />
            </div>
            <div className="flex justify-between text-[12.5px] font-semibold text-text-primary">
              <span>Balance Due</span>
              <span className={outstandingPaise > 0 ? 'text-[#dc2626] dark:text-[#f87171]' : ''}>
                <Money paise={Math.max(0, outstandingPaise)} />
              </span>
            </div>
          </div>

          {invoice?.notes && (
            <p className="px-1 text-[12px] text-text-secondary">Notes: {invoice.notes}</p>
          )}
        </div>
      )}
    </Sheet>
  );
}
