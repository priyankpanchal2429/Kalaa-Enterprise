import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Download, Package, Truck } from 'lucide-react';
import {
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  type OrderStatus,
  type PaymentStatus,
} from '@kalaa/shared';
import { apiRequest, downloadAuthorizedFile } from '../../lib/api';
import { useApp } from '../../contexts/AppContext';
import {
  Badge,
  Button,
  CopyCode,
  InfoSection,
  Money,
  OrderStepper,
  PageLoader,
  orderStatusTone,
} from '../../components/ui';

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
  const [data, setData] = useState<OrderDetailPayload | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const resp = await apiRequest<OrderDetailPayload>(`/api/v1/orders/${id}`);
      setData(resp);
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  }, [id, toast]);

  useEffect(() => {
    load();
  }, [load, liveTick]);

  const handleCancel = async () => {
    if (!data) return;
    try {
      await apiRequest(`/api/v1/orders/${data.order._id}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Cancelled by customer' }),
      });
      toast('Order cancelled', 'info');
      load();
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  if (loading) return <PageLoader />;
  if (!data) return null;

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
    <div className="mx-auto max-w-2xl space-y-5">
      {/* Reference-style top header */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => navigate('/customer/orders')}
          aria-label="Back to orders"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--bg-cell)] text-[var(--label)] transition-colors hover:bg-[var(--bg-elevated)] cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <h1 className="text-[16px] font-semibold">Order Details</h1>
        <div className="w-10" />
      </div>

      {/* Order ID + Progress Stepper */}
      <div className="space-y-4 rounded-[var(--radius-lg)] bg-[var(--bg-cell)] p-5 shadow-[var(--shadow-card)]">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--bg-grouped)]">
              <Package className="h-5 w-5 text-[var(--label)]" strokeWidth={1.7} />
            </div>
            <div>
              <p className="text-[12px] text-[var(--label-2)]">Order ID</p>
              <CopyCode code={order.orderNumber} />
            </div>
          </div>
          <Badge tone={orderStatusTone(order.status)}>
            {ORDER_STATUS_LABELS[order.status]}
          </Badge>
        </div>

        <OrderStepper status={order.status} />
      </div>

      {/* Primary Action */}
      {invoice ? (
        <Button
          size="lg"
          className="w-full"
          onClick={() =>
            downloadAuthorizedFile(
              `/api/v1/finance/invoices/${invoice._id}/pdf`,
              `${invoice.invoiceNumber}.pdf`,
            )
          }
        >
          <Download className="h-4 w-4" />
          Download invoice ({invoice.invoiceNumber})
        </Button>
      ) : order.status === 'NEW_ORDER' ? (
        <Button variant="danger" size="lg" className="w-full" onClick={handleCancel}>
          Cancel order
        </Button>
      ) : null}

      {/* Summary InfoSection (Reference white rows inside grey container) */}
      <InfoSection
        title="Order summary"
        icon={<Truck className="h-4 w-4" />}
        rows={[
          { label: 'Ordered qty', value: `${totalOrdered}` },
          { label: 'Delivered qty', value: `${totalDelivered}` },
          { label: 'Remaining qty', value: `${totalRemaining}` },
          {
            label: 'Payment status',
            value: (
              <Badge tone={orderStatusTone(order.paymentStatus)}>
                {PAYMENT_STATUS_LABELS[order.paymentStatus]}
              </Badge>
            ),
          },
          { label: 'Order total', value: <Money paise={order.totalPaise} /> },
          ...(order.customerNotes ? [{ label: 'Note', value: order.customerNotes }] : []),
        ]}
      />

      {/* Product breakdown */}
      <section className="rounded-[var(--radius-lg)] bg-[var(--bg-cell)] p-3.5 shadow-[var(--shadow-card)]">
        <p className="mb-2.5 px-1 text-[13px] font-medium text-[var(--label-2)]">Items</p>
        <div className="divide-y divide-[var(--separator)] rounded-[var(--radius-md)] bg-[var(--bg-grouped)] px-4">
          {items.map((item) => (
            <div key={item._id} className="py-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[14px] font-semibold">
                    {item.productSnapshot.name}
                    {item.productSnapshot.variantLabel
                      ? ` (${item.productSnapshot.variantLabel})`
                      : ''}
                  </p>
                  <p className="mt-0.5 text-[12px] text-[var(--label-2)] tabular-nums">
                    Ordered {item.orderedQty} · Delivered {item.deliveredQty} · Remaining{' '}
                    {item.remainingQty} {item.productSnapshot.unit}
                  </p>
                </div>
                <p className="text-[14px] font-semibold">
                  <Money paise={item.lineTotalPaise} />
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Activity Timeline */}
      <section className="rounded-[var(--radius-lg)] bg-[var(--bg-cell)] p-5 shadow-[var(--shadow-card)]">
        <p className="mb-4 text-[13px] font-medium text-[var(--label-2)]">Activity timeline</p>
        <div className="space-y-4">
          {timeline.map((ev, idx) => (
            <div key={`${ev.date}-${idx}`} className="flex gap-3">
              <div className="w-20 shrink-0 text-[12px] text-[var(--label-2)] tabular-nums">
                {new Date(ev.date).toLocaleDateString('en-IN', {
                  day: 'numeric',
                  month: 'short',
                })}
              </div>
              <div className="relative flex flex-col items-center">
                <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--label)] text-[var(--bg-grouped)]">
                  <Check className="h-3 w-3" strokeWidth={2.5} />
                </div>
                {idx < timeline.length - 1 && (
                  <div className="mt-1 h-full w-px border-l border-dashed border-[var(--separator)]" />
                )}
              </div>
              <p className="pb-1 text-[13px] leading-snug text-[var(--label)]">{ev.text}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
