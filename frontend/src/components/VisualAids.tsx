import React from 'react';
import { Money, OdometerText } from './ui';
import { cx } from '@/utils/cx';

/** Animated circular SVG donut indicator for collection / payment completion ratio. */
export function CollectionDonut({
  percent,
  size = 46,
  strokeColor = '#16a34a',
  darkStrokeColor,
  className = '',
}: {
  percent: number;
  size?: number;
  strokeColor?: string;
  darkStrokeColor?: string;
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const radius = 16;
  const circumference = 2 * Math.PI * radius; // ~100.53
  const dashOffset = circumference * (1 - clamped / 100);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 42 42"
      className={cx('shrink-0', className)}
      aria-label={`${clamped}%`}
    >
      <circle
        cx="21"
        cy="21"
        r={radius}
        fill="none"
        stroke="var(--fintech-surface-soft)"
        strokeWidth="4.5"
      />
      <circle
        cx="21"
        cy="21"
        r={radius}
        fill="none"
        stroke={strokeColor}
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={dashOffset}
        transform="rotate(-90 21 21)"
        className={cx(
          'transition-[stroke-dashoffset] duration-700 ease-out',
          darkStrokeColor && `dark:[stroke:${darkStrokeColor}]`,
        )}
      />
    </svg>
  );
}

/** Animated inline SVG sparkline computed dynamically from numeric values. */
export function MiniSparkline({
  values,
  width = 58,
  height = 20,
  className = '',
}: {
  values: number[];
  width?: number;
  height?: number;
  className?: string;
}) {
  const clean = values.length >= 2 ? values.slice(0, 8).reverse() : [0, 0];
  const min = Math.min(...clean);
  const max = Math.max(...clean);
  const range = Math.max(1, max - min);
  const padX = 2;
  const padY = 3;
  const usableW = width - padX * 2;
  const usableH = height - padY * 2;

  const points = clean
    .map((v, idx) => {
      const x = padX + (idx / Math.max(1, clean.length - 1)) * usableW;
      const y = padY + (1 - (v - min) / range) * usableH;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className={cx('shrink-0 text-text-primary', className)}
      aria-hidden="true"
    >
      <polyline
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
        className="anim-svg-line"
        style={{ '--svg-dash': '140' } as React.CSSProperties}
      />
    </svg>
  );
}

/** Multi-segment horizontal visual bar showing order fulfillment pipeline split. */
export function PipelineStageBar({
  segments,
  className = '',
}: {
  segments: Array<{ label: string; count: number; colorClass: string }>;
  className?: string;
}) {
  const total = segments.reduce((sum, s) => sum + Math.max(0, s.count), 0);
  return (
    <div
      className={cx(
        'anim-sweep flex h-1.5 w-full gap-0.5 overflow-hidden rounded-full bg-[var(--fintech-surface-soft)]',
        className,
      )}
      role="img"
      aria-label={segments.map((s) => `${s.label}: ${s.count}`).join(', ')}
    >
      {total === 0 ? (
        <div className="h-full w-full rounded-full bg-[var(--fintech-surface-soft)]" />
      ) : (
        segments
          .filter((s) => s.count > 0)
          .map((s) => (
            <div
              key={s.label}
              className={cx('h-full rounded-full transition-[width] duration-700', s.colorClass)}
              style={{ width: `${Math.max(6, Math.round((s.count / total) * 100))}%` }}
              title={`${s.label}: ${s.count}`}
            />
          ))
      )}
    </div>
  );
}

/** Visual proportion bars highlighting top receivable balances at a glance. */
export function ReceivableShareList({
  items,
  totalPaise,
  onSelect,
}: {
  items: Array<{ id: string; name: string; paise: number }>;
  totalPaise: number;
  onSelect?: (id: string) => void;
}) {
  const maxRef = Math.max(1, totalPaise, ...items.map((i) => i.paise));
  return (
    <div className="space-y-2.5">
      {items.map((item, idx) => {
        const pct = Math.max(4, Math.min(100, Math.round((item.paise / maxRef) * 100)));
        return (
          <div
            key={item.id}
            onClick={onSelect ? () => onSelect(item.id) : undefined}
            className={cx('space-y-1', onSelect && 'cursor-pointer hover:opacity-85')}
          >
            <div className="flex items-center justify-between gap-2 text-[12px]">
              <span className="truncate font-medium text-text-primary">{item.name}</span>
              <span className="shrink-0 font-semibold text-text-primary tabular-nums">
                <Money paise={item.paise} compact />
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--fintech-surface-soft)]">
              <div
                className={cx(
                  'anim-sweep h-full rounded-full bg-text-primary transition-[width] duration-700',
                  idx > 0 && 'opacity-60',
                )}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Animated % readout pairing OdometerText with tabular layout. */
export function OdometerPercent({ value, className = '' }: { value: number; className?: string }) {
  const safe = Math.max(0, Math.min(100, Math.round(value)));
  return <OdometerText value={`${safe}%`} className={className} />;
}
