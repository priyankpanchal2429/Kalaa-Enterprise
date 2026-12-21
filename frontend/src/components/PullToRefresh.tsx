import React, { useEffect, useRef, useState } from 'react';
import { RiRefreshLine } from '@remixicon/react';
import { Spinner } from '@/components/base/spinner/spinner';
import { useApp } from '@/contexts/AppContext';
import { cx } from '@/utils/cx';

const PULL_THRESHOLD = 42;
const MAX_PULL = 80;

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
  const startXRef = useRef<number | null>(null);
  const pullRef = useRef(0);
  const refreshingRef = useRef(refreshing);
  const triggerRef = useRef(triggerRefresh);

  refreshingRef.current = refreshing;
  triggerRef.current = triggerRefresh;

  useEffect(() => {
    const scroller = scrollRef.current;
    if (!scroller) return;

    const onTouchStart = (e: TouchEvent) => {
      if (refreshingRef.current || e.touches.length !== 1) return;
      if (scroller.scrollTop > 2) return;
      startYRef.current = e.touches[0]?.clientY ?? null;
      startXRef.current = e.touches[0]?.clientX ?? null;
      pullRef.current = 0;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (startYRef.current === null || refreshingRef.current) return;
      if (scroller.scrollTop > 2) {
        startYRef.current = null;
        startXRef.current = null;
        pullRef.current = 0;
        setPullDistance(0);
        return;
      }
      const currentY = e.touches[0]?.clientY ?? startYRef.current;
      const currentX = e.touches[0]?.clientX ?? startXRef.current ?? 0;
      const delta = currentY - startYRef.current;
      const deltaX = Math.abs(currentX - (startXRef.current ?? currentX));
      if (deltaX > Math.abs(delta)) {
        startYRef.current = null;
        startXRef.current = null;
        pullRef.current = 0;
        setPullDistance(0);
        return;
      }
      if (delta > 6) {
        if (e.cancelable) e.preventDefault();
        const damped = Math.min(MAX_PULL, delta * 0.52);
        pullRef.current = damped;
        setPullDistance(damped);
      } else {
        pullRef.current = 0;
        setPullDistance(0);
      }
    };

    const finishPull = () => {
      if (startYRef.current === null) return;
      const pulled = pullRef.current;
      startYRef.current = null;
      pullRef.current = 0;
      setPullDistance(0);
      if (pulled >= PULL_THRESHOLD && !refreshingRef.current) {
        void triggerRef.current();
      }
    };

    scroller.addEventListener('touchstart', onTouchStart, { passive: true });
    scroller.addEventListener('touchmove', onTouchMove, { passive: false });
    scroller.addEventListener('touchend', finishPull, { passive: true });
    scroller.addEventListener('touchcancel', finishPull, { passive: true });

    return () => {
      scroller.removeEventListener('touchstart', onTouchStart);
      scroller.removeEventListener('touchmove', onTouchMove);
      scroller.removeEventListener('touchend', finishPull);
      scroller.removeEventListener('touchcancel', finishPull);
    };
  }, [scrollRef]);

  const visible = refreshing || pullDistance > 6;
  const ready = pullDistance >= PULL_THRESHOLD;

  return (
    <div className="relative w-full">
      {/* Floating Pull / Refresh Pill */}
      <div
        className={cx(
          'pointer-events-none flex justify-center overflow-hidden transition-all duration-200 ease-out',
          visible ? 'mb-3 opacity-100' : 'mb-0 h-0 opacity-0',
        )}
        style={
          refreshing
            ? { height: '40px' }
            : pullDistance > 6
              ? { height: `${Math.max(36, Math.round(pullDistance * 0.8))}px` }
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
