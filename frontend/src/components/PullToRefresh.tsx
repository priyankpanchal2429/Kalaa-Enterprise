import React, { useRef, useState } from 'react';
import { RiRefreshLine } from '@remixicon/react';
import { Spinner } from '@/components/base/spinner/spinner';
import { useApp } from '@/contexts/AppContext';
import { cx } from '@/utils/cx';

const PULL_THRESHOLD = 64;
const MAX_PULL = 92;

export function PullToRefresh({
  scrollRef,
  children,
}: {
  scrollRef: React.RefObject<HTMLElement | null>;
  children: React.ReactNode;
}) {
  const { refreshing, triggerRefresh } = useApp();
  const [pullDistance, setPullDistance] = useState(0);
  const startYRef = useRef<number | null>(null);

  const onTouchStart = (e: React.TouchEvent) => {
    if (refreshing) return;
    const scroller = scrollRef.current;
    if (scroller && scroller.scrollTop > 2) return;
    startYRef.current = e.touches[0]?.clientY ?? null;
  };

  const onTouchMove = (e: React.TouchEvent) => {
    if (startYRef.current === null || refreshing) return;
    const scroller = scrollRef.current;
    if (scroller && scroller.scrollTop > 2) {
      startYRef.current = null;
      setPullDistance(0);
      return;
    }
    const currentY = e.touches[0]?.clientY ?? startYRef.current;
    const delta = currentY - startYRef.current;
    if (delta > 0) {
      // Damped pull distance for smooth native feel
      setPullDistance(Math.min(MAX_PULL, delta * 0.48));
    } else {
      setPullDistance(0);
    }
  };

  const onTouchEnd = () => {
    if (startYRef.current === null) return;
    startYRef.current = null;
    if (pullDistance >= PULL_THRESHOLD) {
      setPullDistance(0);
      void triggerRefresh();
    } else {
      setPullDistance(0);
    }
  };

  const visible = refreshing || pullDistance > 8;
  const ready = pullDistance >= PULL_THRESHOLD;

  return (
    <div
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      className="relative w-full"
    >
      {/* Floating Pull / Refresh Pill */}
      <div
        className={cx(
          'pointer-events-none flex justify-center overflow-hidden transition-all duration-200 ease-out',
          visible ? 'mb-3 opacity-100' : 'mb-0 h-0 opacity-0',
        )}
        style={
          refreshing
            ? { height: '40px' }
            : pullDistance > 8
              ? { height: `${Math.max(36, Math.round(pullDistance * 0.65))}px` }
              : undefined
        }
      >
        <div className="inline-flex h-9 items-center gap-2 rounded-full border border-border-default bg-[var(--fintech-surface)] px-3.5 text-caption-1-semibold text-text-primary shadow-[var(--fintech-card-shadow)]">
          {refreshing ? (
            <>
              <Spinner size="xs" className="text-text-primary" aria-hidden />
              <span>Refreshing...</span>
            </>
          ) : (
            <>
              <RiRefreshLine
                className={cx(
                  'h-3.5 w-3.5 transition-transform duration-150',
                  ready && 'rotate-180',
                )}
              />
              <span>{ready ? 'Release to refresh' : 'Pull to refresh'}</span>
            </>
          )}
        </div>
      </div>

      {children}
    </div>
  );
}
