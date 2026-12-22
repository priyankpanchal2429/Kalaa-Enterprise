import React, { useEffect, useRef, useState } from 'react';
import { RiRefreshLine } from '@remixicon/react';
import { Spinner } from '@/components/base/spinner/spinner';
import { useApp } from '@/contexts/AppContext';
import { cx } from '@/utils/cx';

const PULL_THRESHOLD = 36;
const MAX_PULL = 76;

export function PullToRefresh({
  scrollRef,
  children,
}: {
  scrollRef: React.RefObject<HTMLElement | null>;
  children: React.ReactNode;
}) {
  const { refreshing, triggerRefresh } = useApp();
  const [pullDistance, setPullDistance] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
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
      setIsDragging(false);
      setPullDistance(0);
    };

    const isAtTop = () =>
      scroller.scrollTop <= 1 && (typeof window === 'undefined' || window.scrollY <= 1);

    const onTouchStart = (e: TouchEvent) => {
      if (refreshingRef.current || e.touches.length !== 1) return;
      if (document.body.style.overflow === 'hidden' || document.querySelector('[role="dialog"]')) return;
      if (!isAtTop()) return;
      startYRef.current = e.touches[0]?.clientY ?? null;
      startXRef.current = e.touches[0]?.clientX ?? null;
      draggingRef.current = false;
      pullRef.current = 0;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (startYRef.current === null || refreshingRef.current) return;
      if (!isAtTop() && !draggingRef.current) {
        reset();
        return;
      }
      const currentY = e.touches[0]?.clientY ?? startYRef.current;
      const currentX = e.touches[0]?.clientX ?? startXRef.current ?? 0;
      const delta = currentY - startYRef.current;
      const deltaX = Math.abs(currentX - (startXRef.current ?? currentX));

      if (!draggingRef.current) {
        if (deltaX > 6 && deltaX >= delta * 0.75) {
          reset();
          return;
        }
        // Require intentional downward pull so horizontal pills / tiny taps never trigger PTR
        if (delta > 8 && delta > deltaX * 1.4) {
          draggingRef.current = true;
          setIsDragging(true);
        } else {
          return;
        }
      }

      if (delta > 0) {
        if (e.cancelable) e.preventDefault();
        const damped = Math.min(MAX_PULL, delta * 0.5);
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
  const progress = Math.min(1, pullDistance / PULL_THRESHOLD);
  const pillOffsetY = refreshing ? 6 : Math.round(pullDistance * 0.32) - 8;
  const contentOffsetY = refreshing ? 44 : Math.round(pullDistance * 0.48);

  return (
    <div className="relative w-full">
      {/* Dead-center Floating Refresh Pill (flex justify-center avoids transform/translate conflict) */}
      <div
        aria-live="polite"
        className={cx(
          'pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+56px)] z-30 flex justify-center lg:top-[72px]',
          !isDragging && 'transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
          visible ? 'opacity-100' : 'opacity-0',
        )}
        style={{ transform: `translateY(${visible ? pillOffsetY : -14}px)` }}
      >
        <div
          className={cx(
            'inline-flex h-9 items-center gap-2 rounded-full px-4 text-caption-1-semibold shadow-lg transition-colors duration-200',
            refreshing || ready
              ? 'fintech-black-card text-white'
              : 'fintech-dock border border-border-default text-text-primary',
          )}
        >
          {refreshing ? (
            <>
              <Spinner size="sm" className="text-white" aria-hidden />
              <span>Refreshing...</span>
            </>
          ) : (
            <>
              <RiRefreshLine
                className="h-4 w-4 shrink-0"
                style={{ transform: `rotate(${Math.round(progress * 220)}deg)` }}
              />
              <span>{ready ? 'Release to refresh' : 'Pull to refresh'}</span>
            </>
          )}
        </div>
      </div>

      {/* Smooth Elastic Content Offset (only create transform layer while pulling so fixed children never trap) */}
      <div
        className={cx(
          'w-full',
          (isDragging || contentOffsetY > 0) && 'will-change-transform',
          !isDragging &&
            contentOffsetY > 0 &&
            'transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
        )}
        style={{ transform: contentOffsetY > 0 ? `translateY(${contentOffsetY}px)` : undefined }}
      >
        {children}
      </div>
    </div>
  );
}
