import { Card, Money } from './ui';

interface OrderPoint {
  _id: string;
  orderNumber: string;
  totalPaise: number;
}

export function OrderVolumeChart({ orders }: { orders: OrderPoint[] }) {
  const slice = orders.slice(0, 7).reverse();
  const maxPaise = Math.max(1, ...slice.map((o) => o.totalPaise));
  const totalSlicePaise = slice.reduce((sum, o) => sum + o.totalPaise, 0);

  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-footnote-semibold text-text-primary">Recent Order Volume</p>
          <p className="mt-0.5 text-caption-1-regular text-text-secondary">
            {slice.length > 0 ? (
              <>
                <Money paise={totalSlicePaise} compact /> across latest {slice.length} orders
              </>
            ) : (
              'Waiting for first order'
            )}
          </p>
        </div>
        <span className="rounded-full bg-background-secondary-default px-2.5 py-0.5 text-caption-2-medium text-text-secondary">
          Live
        </span>
      </div>

      {slice.length === 0 ? (
        <div className="mt-5 flex h-24 items-center justify-center rounded-xl bg-background-secondary-default text-caption-1-regular text-text-tertiary">
          No order volume yet
        </div>
      ) : (
        <div
          className="mt-5 grid h-28 items-end gap-2.5 px-1"
          style={{ gridTemplateColumns: `repeat(${slice.length}, minmax(0, 1fr))` }}
        >
          {slice.map((o) => {
            const pct = Math.max(16, Math.round((o.totalPaise / maxPaise) * 100));
            const shortCode = o.orderNumber.split('-').pop() || o.orderNumber.slice(-4);
            return (
              <div
                key={o._id}
                className="flex h-full flex-col items-center justify-end gap-1.5"
                title={`${o.orderNumber}`}
              >
                <div
                  className="w-3.5 rounded-full bg-text-primary transition-[height] duration-300"
                  style={{ height: `${pct}%` }}
                />
                <span className="doc-code text-[10px] text-text-tertiary">#{shortCode}</span>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
