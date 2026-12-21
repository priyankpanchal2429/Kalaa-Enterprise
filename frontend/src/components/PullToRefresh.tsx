import React, { useEffect, useRef, useState } from 'react';
import { RiRefreshLine } from '@remixicon/react';
import { Spinner } from '@/components/base/spinner/spinner';
import { useApp } from '@/contexts/AppContext';
import { cx } from '@/utils/cx';

const PULL_THRESHOLD = 32;
const MAX_PULL = 72;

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
  const draggingRef = useRef(false);
  const refreshingRef = useRef(refreshing);
  const triggerRef = useRef(triggerRefresh);

  refreshingRef.current = refreshing;
  triggerRef.current = triggerRefresh;

  useEffect(() => {
    const scroller = scrollRef.current;
    if (!scroller) return;

    const reset = () => {
      startYRef.current = null;
      startXRef.current = null;
      draggingRef.current = false;
      pullRef.current = 0;
      setPullDistance(0);
    };

    const onTouchStart = (e: TouchEvent) => {
      if (refreshingRef.current || e.touches.length !== 1) return;
      if (scroller.scrollTop > 1) return;
      startYRef.current = e.touches[0]?.clientY ?? null;
      startXRef.current = e.touches[0]?.clientX ?? null;
      draggingRef.current = false;
      pullRef.current = 0;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (startYRef.current === null || refreshingRef.current) return;
      if (scroller.scrollTop > 1 && !draggingRef.current) {
        reset();
        return;
      }
      const currentY = e.touches[0]?.clientY ?? startYRef.current;
      const currentX = e.touches[0]?.clientX ?? startXRef.current ?? 0;
      const delta = currentY - startYRef.current;
      const deltaX = Math.abs(currentX - (startXRef.current ?? currentX));

      if (!draggingRef.current) {
        if (deltaX > Math.abs(delta) && deltaX > 4) {
          reset();
          return;
        }
        // Lock downward pull BEFORE iOS native rubber-banding captures the gesture
        if (delta > 1) {
          draggingRef.current = true;
        } else {
          return;
        }
      }

      if (delta > 0) {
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
      reset();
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
      {/* Fixed Floating Pull / Refresh Pill (always visible regardless of scroll depth) */}
      <div
        className={cx(
          'pointer-events-none fixed left-1/2 top-[calc(env(safe-area-inset-top)+56px)] z-50 -translate-x-1/2 transition-all duration-200 ease-out lg:top-6',
          visible ? 'opacity-100 scale-100' : 'opacity-0 scale-95',
        )}
        style={
          !refreshing && pullDistance > 6
            ? { transform: `translate(-50%, ${Math.round(pullDistance * 0.35)}px)` }
            : undefined
        }
      >
        <div className="inline-flex h-9 items-center gap-2 rounded-full border border-border-default bg-[var(--fintech-surface)] px-3.5 text-caption-1-semibold text-text-primary shadow-lg">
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
