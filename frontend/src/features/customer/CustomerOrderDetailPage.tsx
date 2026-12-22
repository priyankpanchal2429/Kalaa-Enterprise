import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useCachedQuery } from '@/hooks/use-cached-query';
import {
  RiArrowLeftLine,
  RiBox3Line,
  RiCheckLine,
  RiDownloadLine,
  RiEyeLine,
  RiTruckLine,
} from '@remixicon/react';
import {
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  type OrderStatus,
  type PaymentStatus,
} from '@kalaa/shared';
import { apiRequest, downloadAuthorizedFile } from '@/lib/api';
import { useApp } from '@/contexts/AppContext';
import {
  Button,
  Card,
  CopyCode,
  DesktopPageHeader,
  EmptyState,
  InfoSection,
  Money,
  OrderStepper,
  PageHeading,
  PageLoader,
  Sheet,
  StatusDot,
  formatDateShort,
  orderStatusTone,
} from '@/components/ui';
import { InvoiceViewSheet } from '@/components/InvoiceViewSheet';

interface OrderDetailPayload {
  order: {
    _id: string;
    orderNumber: string;
    totalPaise: number;
    subtotalPaise: number;
    gstPaise: number;
    status: OrderStatus;
    paymentStatus: PaymentStatus;
    customerNotes?: string;
    createdAt: string;
    confirmedAt?: string;
    cancelledAt?: string;
  };
  items: Array<{
    _id: string;
    productSnapshot: { name: string; variantLabel?: string; unit: string; sku: string };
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
    items: Array<{ productName: string; dispatchedQty: number; deliveredQty: number }>;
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

export function CustomerOrderDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { liveTick, toast } = useApp();
  const [cancelling, setCancelling] = useState(false);
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);
  const [downloadingInv, setDownloadingInv] = useState(false);
  const [viewingInvoiceId, setViewingInvoiceId] = useState<string | null>(null);

  const { data, loading, refetch: load } = useCachedQuery<OrderDetailPayload>(
    id ? `customer:order:${id}` : null,
    () => apiRequest<OrderDetailPayload>(`/api/v1/orders/${id}`),
    {
      refreshToken: liveTick,
      onError: (err) => toast(err.message, 'error'),
    },
  );

  const handleCancel = async () => {
    if (!data || cancelling) return;
    setCancelling(true);
    try {
      await apiRequest(`/api/v1/orders/${data.order._id}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Cancelled by customer' }),
      });
      setCancelConfirmOpen(false);
      toast('Order cancelled', 'info');
      await load();
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setCancelling(false);
    }
  };

  if (loading && !data) return <PageLoader />;
  if (!data) {
    return (
      <div className="space-y-4">
        <button
          onClick={() => navigate('/customer/orders')}
          aria-label="Back to orders"
          className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--fintech-surface)] text-text-primary shadow-[var(--fintech-card-shadow)] cursor-pointer"
        >
          <RiArrowLeftLine className="h-4 w-4" />
        </button>
        <EmptyState
          icon={<RiBox3Line className="h-6 w-6" />}
          title="Unable to load order"
          description="Check your connection or retry."
          action={<Button onClick={() => void load()}>Retry</Button>}
        />
      </div>
    );
  }

  const { order, items, deliveries, invoice } = data;
  const totalOrdered = items.reduce((s, i) => s + i.orderedQty, 0);
  const totalDelivered = items.reduce((s, i) => s + i.deliveredQty, 0);
  const totalRemaining = items.reduce((s, i) => s + i.remainingQty, 0);

  const timeline: Array<{ date: string; text: string }> = [
    {
      date: order.createdAt,
      text: `Order ${order.orderNumber} placed (${ORDER_STATUS_LABELS.NEW_ORDER})`,
    },
  ];
  if (order.confirmedAt) {
    timeline.push({ date: order.confirmedAt, text: 'Order confirmed by Kalaa Enterprise' });
  }
  for (const d of deliveries) {
    timeline.push({
      date: d.deliveryDate,
      text: `Delivery update recorded${d.notes ? ` · ${d.notes}` : ''}`,
    });
  }
  if (invoice) {
    timeline.push({
      date: invoice.issuedAt,
      text: `Invoice ${invoice.invoiceNumber} issued`,
    });
  }
  if (order.cancelledAt) {
    timeline.push({ date: order.cancelledAt, text: 'Order cancelled' });
  }
  timeline.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  return (
    <div className="stagger-page w-full space-y-4">
      <DesktopPageHeader
        icon={<RiBox3Line className="h-5 w-5" />}
        title={order.orderNumber}
        countLabel={`${totalOrdered} ordered · ${ORDER_STATUS_LABELS[order.status]}`}
        actions={
          <Button variant="secondary" onClick={() => navigate('/customer/orders')}>
            <RiArrowLeftLine className="h-4 w-4" /> All Orders
          </Button>
        }
      />

      <div className="flex items-center justify-between gap-2 lg:hidden">
        <Button
          size="sm"
          variant="secondary"
          className="h-9 w-9 px-0"
          aria-label="Back to orders"
          onClick={() => navigate('/customer/orders')}
        >
          <RiArrowLeftLine className="h-4 w-4" />
        </Button>
        <PageHeading>Order Details</PageHeading>
        <div className="w-9" />
      </div>

      <Card className="space-y-4 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-[10px] border border-border-default bg-[var(--fintech-surface-soft)] text-text-primary">
              <RiBox3Line className="h-5 w-5" />
            </div>
            <div>
              <p className="text-caption-1-regular text-text-secondary">Order ID</p>
              <CopyCode code={order.orderNumber} />
            </div>
          </div>
          <StatusDot tone={orderStatusTone(order.status)} className="text-[12.5px]">
            {ORDER_STATUS_LABELS[order.status]}
          </StatusDot>
        </div>

        <OrderStepper status={order.status} />
      </Card>

      {invoice ? (
        <div className="grid grid-cols-2 gap-2.5">
          <Button
            size="lg"
            variant="secondary"
            className="w-full"
            onClick={() => setViewingInvoiceId(invoice._id)}
          >
            <RiEyeLine className="h-4 w-4" />
            View Invoice
          </Button>
          <Button
            size="lg"
            className="w-full"
            loading={downloadingInv}
            onClick={() => {
              setDownloadingInv(true);
              void downloadAuthorizedFile(
                `/api/v1/finance/invoices/${invoice._id}/pdf`,
                `${invoice.invoiceNumber}.pdf`,
              )
                .catch((err) => toast((err as Error).message || 'Could not download invoice', 'error'))
                .finally(() => setDownloadingInv(false));
            }}
          >
            <RiDownloadLine className="h-4 w-4" />
            Download PDF
          </Button>
        </div>
      ) : order.status === 'NEW_ORDER' ? (
        <Button variant="danger" size="lg" className="w-full" loading={cancelling} onClick={() => setCancelConfirmOpen(true)}>
          Cancel order
        </Button>
      ) : null}

      <InfoSection
        title="Order summary"
        icon={<RiTruckLine className="h-4 w-4" />}
        rows={[
          { label: 'Ordered qty', value: `${totalOrdered}` },
          { label: 'Delivered qty', value: `${totalDelivered}` },
          { label: 'Remaining qty', value: `${totalRemaining}` },
          {
            label: 'Payment status',
            value: (
              <StatusDot tone={orderStatusTone(order.paymentStatus)} className="text-[12.5px]">
                {PAYMENT_STATUS_LABELS[order.paymentStatus]}
              </StatusDot>
            ),
          },
          { label: 'Order total', value: <Money paise={order.totalPaise} /> },
          ...(order.customerNotes ? [{ label: 'Note', value: order.customerNotes }] : []),
        ]}
      />

      <Card className="p-4">
        <p className="mb-2.5 px-1 text-caption-1-medium text-text-secondary">Items</p>
        <div className="space-y-2.5">
          {items.map((item) => (
            <div
              key={item._id}
              className="rounded-[14px] border border-border-default bg-[var(--fintech-surface-soft)] p-3.5"
            >
              <div className="flex items-baseline justify-between gap-2">
                <p className="min-w-0 truncate text-body-semibold text-text-primary">
                  {item.productSnapshot.name}
                  {item.productSnapshot.variantLabel ? ` (${item.productSnapshot.variantLabel})` : ''}
                  <span className="ml-1.5 text-[11.5px] font-normal text-text-secondary">
                    · {item.productSnapshot.unit}
                  </span>
                </p>
                <p className="shrink-0 text-body-semibold text-text-primary tabular-nums">
                  <Money paise={item.lineTotalPaise} />
                </p>
              </div>
              <div className="mt-2.5 grid grid-cols-4 gap-1 rounded-[10px] border border-border-default bg-[var(--fintech-surface)] px-2 py-2 text-center tabular-nums">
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
            </div>
          ))}
        </div>
      </Card>

      <Card className="p-4 sm:p-5">
        <p className="mb-4 text-caption-1-medium text-text-secondary">Activity timeline</p>
        <div className="space-y-4">
          {timeline.map((ev, idx) => (
            <div key={`${ev.date}-${idx}`} className="flex gap-3">
              <div className="w-20 shrink-0 text-caption-1-regular text-text-secondary tabular-nums">
                {formatDateShort(ev.date)}
              </div>
              <div className="relative flex flex-col items-center">
                <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-text-primary text-background-primary-default">
                  <RiCheckLine className="h-3 w-3" />
                </div>
                {idx < timeline.length - 1 && (
                  <div className="mt-1 h-full w-px border-l border-dashed border-separator-border" />
                )}
              </div>
              <p className="pb-1 text-footnote-regular text-text-primary">{ev.text}</p>
            </div>
          ))}
        </div>
      </Card>

      <Sheet
        open={cancelConfirmOpen}
        onClose={() => setCancelConfirmOpen(false)}
        title={`Cancel ${order.orderNumber}`}
        footer={
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={cancelling}
              onClick={() => setCancelConfirmOpen(false)}
            >
              Keep Order
            </Button>
            <Button
              type="button"
              variant="danger"
              loading={cancelling}
              onClick={() => void handleCancel()}
            >
              Confirm Cancel
            </Button>
          </div>
        }
      >
        <p className="text-[13.5px] leading-relaxed text-text-secondary">
          Are you sure you want to cancel order{' '}
          <strong className="font-semibold text-text-primary">{order.orderNumber}</strong>? This
          notifies Kalaa Enterprise and removes the pending order from dispatch.
        </p>
      </Sheet>

      <InvoiceViewSheet
        invoiceId={viewingInvoiceId}
        fallback={
          invoice
            ? {
                invoiceNumber: invoice.invoiceNumber,
                orderNumber: order.orderNumber,
                status: invoice.status,
                paymentStatus: order.paymentStatus,
                issuedAt: invoice.issuedAt,
                subtotalPaise: order.subtotalPaise,
                gstPaise: order.gstPaise,
                totalPaise: order.totalPaise,
                outstandingPaise: invoice.outstandingPaise,
                items,
              }
            : undefined
        }
        onClose={() => setViewingInvoiceId(null)}
      />
    </div>
  );
}
