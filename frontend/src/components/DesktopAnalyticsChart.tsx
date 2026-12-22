import { useId } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Money, StatusDot } from './ui';

export interface AnalyticsOrderPoint {
  _id: string;
  orderNumber: string;
  totalPaise: number;
  createdAt?: string;
}

/**
 * Interactive monochrome Recharts area chart shared across Admin & Customer desktop dashboards.
 */
export function DesktopAnalyticsChart({
  orders,
  title = 'Order Volume',
  subtitle = 'Value across latest orders',
}: {
  orders: AnalyticsOrderPoint[];
  title?: string;
  subtitle?: string;
}) {
  const gradientId = useId();
  const series = orders
    .slice(0, 10)
    .reverse()
    .map((o) => ({
      code: `#${o.orderNumber.split('-').pop() || o.orderNumber.slice(-4)}`,
      orderNumber: o.orderNumber,
      rupees: Math.round(o.totalPaise / 100),
      totalPaise: o.totalPaise,
      date: o.createdAt
        ? new Date(o.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
        : '',
    }));

  const totalPaise = series.reduce((sum, item) => sum + item.totalPaise, 0);

  return (
    <section className="flex h-full flex-col justify-between rounded-2xl border border-border-default bg-[var(--fintech-surface)] p-5 shadow-[var(--fintech-card-shadow)]">
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <h3 className="text-[15px] font-semibold tracking-[-0.01em] text-text-primary">
            {title}
          </h3>
          <p className="mt-0.5 text-caption-1-regular text-text-secondary">
            {series.length > 0 ? (
              <>
                <Money paise={totalPaise} compact /> · {subtitle} ({series.length})
              </>
            ) : (
              subtitle
            )}
          </p>
        </div>
        <StatusDot tone="green" className="text-caption-2-semibold text-text-secondary">
          Live
        </StatusDot>
      </div>

      {series.length === 0 ? (
        <div className="flex min-h-52 flex-1 items-center justify-center rounded-xl bg-[var(--fintech-surface-soft)] text-body-2-regular text-text-tertiary">
          No order activity recorded yet
        </div>
      ) : (
        <div className="h-52 w-full flex-1">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={series} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--color-text-primary)" stopOpacity={0.18} />
                  <stop offset="100%" stopColor="var(--color-text-primary)" stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="var(--color-separator-border)"
              />
              <XAxis
                dataKey="code"
                axisLine={false}
                tickLine={false}
                tick={{ fill: 'var(--color-text-tertiary)', fontSize: 11 }}
                dy={6}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: 'var(--color-text-tertiary)', fontSize: 11 }}
                tickFormatter={(val: number) =>
                  val >= 100000
                    ? `₹${(val / 100000).toFixed(1)}L`
                    : val >= 1000
                      ? `₹${Math.round(val / 1000)}k`
                      : `₹${val}`
                }
              />
              <Tooltip
                cursor={{ stroke: 'var(--color-border-strong)', strokeWidth: 1 }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const point = payload[0]?.payload as (typeof series)[number] | undefined;
                  if (!point) return null;
                  return (
                    <div className="rounded-xl border border-border-default bg-[var(--fintech-surface)] px-3 py-2 text-[12px] shadow-lg">
                      <p className="doc-code font-semibold text-text-primary">
                        {point.orderNumber}
                      </p>
                      {point.date && (
                        <p className="text-[11px] text-text-tertiary">{point.date}</p>
                      )}
                      <p className="mt-1 text-[13px] font-bold text-text-primary tabular-nums">
                        <Money paise={point.totalPaise} />
                      </p>
                    </div>
                  );
                }}
              />
              <Area
                type="monotone"
                dataKey="rupees"
                stroke="var(--color-text-primary)"
                strokeWidth={2.25}
                fill={`url(#${gradientId})`}
                isAnimationActive
                animationDuration={950}
                animationEasing="ease-out"
                activeDot={{
                  r: 5,
                  fill: 'var(--color-text-primary)',
                  stroke: 'var(--fintech-surface)',
                  strokeWidth: 2,
                }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
